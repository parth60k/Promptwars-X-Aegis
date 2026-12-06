from pathlib import Path
from typing import Generator

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine, func, select
from sqlalchemy.orm import Session, sessionmaker

from app.config import settings
from app.database import Base, get_db
from app.main import app
from app.models import PortfolioProject, VerificationEvent
from app.services.ai_vision import _GeminiVisionOutput

FAKE_JPEG = b"\xff\xd8\xff\xe0" + b"\x00" * 24
FAKE_PNG = b"\x89PNG\r\n\x1a\n\x00\x00\x00\rIHDR" + b"\x00" * 24
FAKE_WEBP = b"RIFF\x24\x00\x00\x00WEBPVP8 " + b"\x00" * 24


@pytest.fixture()
def portfolio_env(
    tmp_path: Path,
    monkeypatch: pytest.MonkeyPatch,
) -> Generator[dict, None, None]:
    db_file = tmp_path / "phase2_test.db"
    upload_dir = tmp_path / "uploads"
    upload_dir.mkdir(parents=True, exist_ok=True)
    monkeypatch.setattr(settings, "UPLOAD_DIR", str(upload_dir))
    monkeypatch.setattr(settings, "GEMINI_API_KEY", "")

    engine = create_engine(
        f"sqlite:///{db_file}",
        connect_args={"check_same_thread": False},
        future=True,
    )
    TestingSessionLocal = sessionmaker(
        autocommit=False,
        autoflush=False,
        bind=engine,
        class_=Session,
    )
    Base.metadata.create_all(bind=engine)

    def override_get_db() -> Generator[Session, None, None]:
        db = TestingSessionLocal()
        try:
            yield db
        finally:
            db.close()

    app.dependency_overrides[get_db] = override_get_db
    try:
        client = TestClient(app)
        yield {"client": client, "upload_dir": upload_dir, "SessionLocal": TestingSessionLocal}
    finally:
        app.dependency_overrides.clear()
        engine.dispose()


def _create_worker(
    client: TestClient,
    name: str = "Ramesh",
    trade: str = "electrician",
) -> tuple[str, dict[str, str]]:
    resp = client.post(
        "/api/workers",
        json={
            "name": name,
            "primary_trade": trade,
            "skills": [],
            "location": "Akurdi",
            "preferred_language": "en",
        },
    )
    assert resp.status_code == 201
    data = resp.json()
    return data["public_id"], {"Authorization": f"Bearer {data['owner_access_token']}"}


def test_valid_image_upload_jpeg_png_webp_and_before_after(portfolio_env: dict) -> None:
    client: TestClient = portfolio_env["client"]
    upload_dir: Path = portfolio_env["upload_dir"]
    worker_id, headers = _create_worker(client)

    resp = client.post(
        f"/api/workers/{worker_id}/projects",
        headers=headers,
        data={
            "title": "8-Way MCB Panel Replacement",
            "trade_tag": "Electrician",
            "description": "Replaced legacy fuse box with 8-way MCB board.",
            "worker_context": "2BHK flat main board upgrade",
            "skills": '["mcb panel wiring", "earthing", "mcb panel wiring"]',
            "ai_assisted": "true",
        },
        files=[
            ("images", ("panel.jpg", FAKE_JPEG, "image/jpeg")),
            ("images", ("wiring.webp", FAKE_WEBP, "image/webp")),
            ("before_image", ("old.png", FAKE_PNG, "image/png")),
            ("after_image", ("new.jpg", FAKE_JPEG, "image/jpeg")),
        ],
    )
    assert resp.status_code == 201
    data = resp.json()

    assert data["public_project_id"].startswith("PRJ-")
    assert data["title"] == "8-Way MCB Panel Replacement"
    assert data["trade_tag"] == "electrician"
    assert data["skills"] == ["mcb panel wiring", "earthing"]
    assert data["worker_context"] == "2BHK flat main board upgrade"
    assert data["ai_assisted"] is True
    assert data["status"] == "SUBMITTED"
    assert data["confirmed_at"] is None
    assert len(data["image_paths"]) == 2
    assert data["before_image_path"].endswith(".png")
    assert data["after_image_path"].endswith(".jpg")

    for url in [*data["image_paths"], data["before_image_path"], data["after_image_path"]]:
        assert url.startswith("/uploads/projects/")
        rel = url[len("/uploads/"):]
        assert (upload_dir / rel).is_file()


def test_unsupported_and_spoofed_image_type_rejected(portfolio_env: dict) -> None:
    client: TestClient = portfolio_env["client"]
    upload_dir: Path = portfolio_env["upload_dir"]
    worker_id, headers = _create_worker(client)

    # Spoofed .jpg filename & image/jpeg MIME header containing HTML payload
    spoofed = client.post(
        f"/api/workers/{worker_id}/projects",
        headers=headers,
        data={
            "title": "Fake photo",
            "trade_tag": "electrician",
            "description": "Should reject spoofed bytes.",
        },
        files=[("images", ("evil.jpg", b"<html><script>alert(1)</script></html>", "image/jpeg"))],
    )
    assert spoofed.status_code == 400

    # PDF upload on pre-save metadata suggestion endpoint
    pdf_resp = client.post(
        "/api/projects/suggest-metadata",
        files={"image": ("manual.pdf", b"%PDF-1.4\n...", "application/pdf")},
    )
    assert pdf_resp.status_code == 400

    # Ensure no files were written on failed upload
    projects_dir = upload_dir / "projects"
    written = list(projects_dir.glob("*")) if projects_dir.exists() else []
    assert written == []


def test_oversized_image_rejected(
    portfolio_env: dict,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    client: TestClient = portfolio_env["client"]
    worker_id, headers = _create_worker(client)
    monkeypatch.setattr(settings, "MAX_UPLOAD_MB", 1)

    oversized_jpeg = FAKE_JPEG + (b"\x00" * (1024 * 1024 + 50))
    resp = client.post(
        f"/api/workers/{worker_id}/projects",
        headers=headers,
        data={
            "title": "Large file",
            "trade_tag": "electrician",
            "description": "Should exceed 1MB limit.",
        },
        files=[("images", ("large.jpg", oversized_jpeg, "image/jpeg"))],
    )
    assert resp.status_code == 413


def test_nonexistent_worker_upload_and_list_rejected(portfolio_env: dict) -> None:
    client: TestClient = portfolio_env["client"]
    upload_dir: Path = portfolio_env["upload_dir"]

    post_resp = client.post(
        "/api/workers/US-9999/projects",
        headers={"Authorization": "Bearer dummy-token"},
        data={
            "title": "Orphan project",
            "trade_tag": "plumber",
            "description": "Worker does not exist.",
        },
        files=[("images", ("pipe.png", FAKE_PNG, "image/png"))],
    )
    assert post_resp.status_code == 404
    assert client.get("/api/workers/US-9999/projects").status_code == 404
    assert not (upload_dir / "projects").exists()


def test_project_persistence_and_worker_association(portfolio_env: dict) -> None:
    client: TestClient = portfolio_env["client"]
    worker_a, headers_a = _create_worker(client, name="Ramesh", trade="electrician")
    worker_b, _headers_b = _create_worker(client, name="Santosh", trade="plumber")

    first = client.post(
        f"/api/workers/{worker_a}/projects",
        headers=headers_a,
        data={
            "title": "Inverter Backup Setup",
            "trade_tag": "electrician",
            "description": "Installed 1100VA inverter.",
            "worker_context": "Installed 1100VA inverter",
        },
        files=[("images", ("a1.png", FAKE_PNG, "image/png"))],
    )
    assert first.status_code == 201

    second = client.post(
        f"/api/workers/{worker_a}/projects",
        headers=headers_a,
        data={
            "title": "Switchboard Upgrade",
            "trade_tag": "electrician",
            "description": "Installed modular switchboard.",
        },
        files=[("images", ("a2.png", FAKE_PNG, "image/png"))],
    )
    assert second.status_code == 201

    worker_a_projects = client.get(f"/api/workers/{worker_a}/projects")
    worker_b_projects = client.get(f"/api/workers/{worker_b}/projects")

    assert worker_a_projects.status_code == 200
    assert worker_b_projects.status_code == 200

    a_list = worker_a_projects.json()
    assert len(a_list) == 2
    # Sorted newest first
    assert a_list[0]["title"] == "Switchboard Upgrade"
    assert a_list[1]["title"] == "Inverter Backup Setup"
    # Worker B has zero projects from Worker A
    assert worker_b_projects.json() == []

    # Worker owner profile also includes projects
    profile = client.get(f"/api/workers/{worker_a}").json()
    assert len(profile["projects"]) == 2
    assert profile["confirmed_project_count"] == 0


def test_ai_metadata_suggestion_mocked_strips_overclaims(
    portfolio_env: dict,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    client: TestClient = portfolio_env["client"]
    monkeypatch.setattr(settings, "GEMINI_API_KEY", "test-key-mocked")

    def fake_gemini_vision(*_args, **_kwargs) -> _GeminiVisionOutput:
        return _GeminiVisionOutput(
            title="Verified Residential Electrical Panel",
            trade_tag="Electrician",
            skills=["mcb wiring", "electrician", "earthing"],
            description=(
                "Client-confirmed installation personally performed at site showing "
                "new distribution box."
            ),
            is_ambiguous=False,
        )

    monkeypatch.setattr("app.services.ai_vision._call_gemini_vision", fake_gemini_vision)

    resp = client.post(
        "/api/projects/suggest-metadata",
        data={"worker_context": "Installed new distribution box", "trade_hint": "electrician"},
        files={"image": ("panel.png", FAKE_PNG, "image/png")},
    )
    assert resp.status_code == 200
    data = resp.json()

    assert data["needs_worker_review"] is True
    assert data["fallback_used"] is False
    assert data["trade_tag"] == "electrician"
    assert data["skills"] == ["mcb wiring", "earthing"]
    assert "verified" not in data["title"].lower()
    assert "client-confirmed" not in data["description"].lower()
    assert "personally performed" not in data["description"].lower()


def test_missing_api_key_uses_manual_metadata_fallback(
    portfolio_env: dict,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    client: TestClient = portfolio_env["client"]
    monkeypatch.setattr(settings, "GEMINI_API_KEY", "")

    resp = client.post(
        "/api/projects/suggest-metadata",
        data={
            "worker_context": "Fixed bathroom pipe leakage and tap replacement",
            "trade_hint": "plumber",
        },
        files={"image": ("pipe.jpg", FAKE_JPEG, "image/jpeg")},
    )
    assert resp.status_code == 200
    data = resp.json()
    assert data["fallback_used"] is True
    assert data["needs_worker_review"] is True
    assert data["trade_tag"] == "plumber"
    assert "pipe repair" in data["skills"] or "leakage repair" in data["skills"]
    assert data["notice"] is not None


def test_ai_timeout_uses_fallback_without_crashing(
    portfolio_env: dict,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    client: TestClient = portfolio_env["client"]
    worker_id, headers = _create_worker(client)

    # First save a project, then trigger suggest-metadata on saved project during Gemini timeout
    created = client.post(
        f"/api/workers/{worker_id}/projects",
        headers=headers,
        data={
            "title": "Shopfront wiring",
            "trade_tag": "electrician",
            "description": "Conduit wiring for shop",
            "worker_context": "Conduit wiring and MCB setup",
        },
        files=[("images", ("shop.png", FAKE_PNG, "image/png"))],
    ).json()

    monkeypatch.setattr(settings, "GEMINI_API_KEY", "test-key-timeout")

    def timeout_vision(*_args, **_kwargs):
        raise TimeoutError("Gemini vision request timed out")

    monkeypatch.setattr("app.services.ai_vision._call_gemini_vision", timeout_vision)

    resp = client.post(
        f"/api/projects/{created['public_project_id']}/suggest-metadata",
        headers=headers,
    )
    assert resp.status_code == 200
    data = resp.json()
    assert data["fallback_used"] is True
    assert data["needs_worker_review"] is True
    assert data["trade_tag"] == "electrician"


def test_no_accidental_client_confirmed_state_or_verification_events(
    portfolio_env: dict,
) -> None:
    client: TestClient = portfolio_env["client"]
    SessionLocal = portfolio_env["SessionLocal"]
    worker_id, headers = _create_worker(client)

    # Even if an adversarial client injects status=CLIENT_CONFIRMED or client_name,
    # Phase 2 creation must force SUBMITTED and null client_name/confirmed_at.
    resp = client.post(
        f"/api/workers/{worker_id}/projects",
        headers=headers,
        data={
            "title": "Switchboard repair",
            "trade_tag": "electrician",
            "description": "Replaced 6-module switchboard.",
            "status": "CLIENT_CONFIRMED",
            "client_name": "Fake Client",
        },
        files=[("images", ("board.png", FAKE_PNG, "image/png"))],
    )
    assert resp.status_code == 201
    data = resp.json()
    assert data["status"] == "SUBMITTED"
    assert data["confirmed_at"] is None
    assert data["client_name"] is None

    with SessionLocal() as db:
        proj = db.scalar(
            select(PortfolioProject).where(
                PortfolioProject.public_project_id == data["public_project_id"]
            )
        )
        assert proj is not None
        assert proj.status == "SUBMITTED"
        assert proj.confirmed_at is None
        assert proj.client_name is None
        event_count = db.scalar(select(func.count()).select_from(VerificationEvent))
        assert event_count == 0


def test_safe_filename_traversal_prevention_and_static_serving(
    portfolio_env: dict,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    client: TestClient = portfolio_env["client"]
    upload_dir: Path = portfolio_env["upload_dir"]
    worker_id, headers = _create_worker(client)

    # Note: TestClient mounts StaticFiles using settings.upload_path captured at import time;
    # ensure static serving route uses the test upload_dir too if needed:
    from fastapi.staticfiles import StaticFiles
    for route in app.routes:
        if getattr(route, "name", None) == "uploads":
            route.app = StaticFiles(directory=str(upload_dir))

    # Send PNG bytes with a malicious traversal filename ending in .jpg
    resp = client.post(
        f"/api/workers/{worker_id}/projects",
        headers=headers,
        data={
            "title": "Traversal test",
            "trade_tag": "electrician",
            "description": "Validates safe filename generation.",
        },
        files=[("images", ("../../etc/passwd.jpg", FAKE_PNG, "image/png"))],
    )
    assert resp.status_code == 201
    url_path = resp.json()["image_paths"][0]
    assert url_path.startswith("/uploads/projects/")
    assert url_path.endswith(".png")
    assert "passwd" not in url_path
    assert ".." not in url_path
    assert str(upload_dir) not in url_path

    # Serve the stored file via HTTP and verify nosniff header
    served = client.get(url_path)
    assert served.status_code == 200
    assert served.content == FAKE_PNG
    assert served.headers.get("x-content-type-options") == "nosniff"
