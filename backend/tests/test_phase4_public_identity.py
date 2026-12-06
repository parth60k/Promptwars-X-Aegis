import json
from pathlib import Path
from typing import Generator, Tuple

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine, select
from sqlalchemy.orm import Session, sessionmaker

from app.config import settings
from app.database import Base, get_db
from app.main import app
from app.models import VerificationRequest, Worker

FAKE_PNG = b"\x89PNG\r\n\x1a\n\x00\x00\x00\rIHDR" + b"\x00" * 24


@pytest.fixture()
def public_env(
    tmp_path: Path,
    monkeypatch: pytest.MonkeyPatch,
) -> Generator[dict, None, None]:
    db_file = tmp_path / "phase4_test.db"
    upload_dir = tmp_path / "uploads"
    upload_dir.mkdir(parents=True, exist_ok=True)
    monkeypatch.setattr(settings, "UPLOAD_DIR", str(upload_dir))
    monkeypatch.setattr(settings, "GEMINI_API_KEY", "")

    engine = create_engine(
        f"sqlite:///{db_file}",
        connect_args={"check_same_thread": False, "timeout": 30},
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
        yield {"client": client, "SessionLocal": TestingSessionLocal}
    finally:
        app.dependency_overrides.clear()
        engine.dispose()


def _setup_worker_with_two_projects(
    client: TestClient,
    show_phone: bool = False,
) -> Tuple[dict, str, dict, dict]:
    w_resp = client.post(
        "/api/workers",
        json={
            "name": "Ramesh Kulkarni",
            "phone": "+919820055555",
            "show_phone_publicly": show_phone,
            "primary_trade": "electrician",
            "skills": ["inverter installation", "mcb panel wiring"],
            "experience_years": 8,
            "location": "Akurdi",
            "daily_rate_inr": 900,
            "bio": "Residential electrical wiring and backup systems.",
            "preferred_language": "mr",
        },
    )
    assert w_resp.status_code == 201
    worker = w_resp.json()
    owner_token = worker["owner_access_token"]
    headers = {"Authorization": f"Bearer {owner_token}"}

    p1 = client.post(
        f"/api/workers/{worker['public_id']}/projects",
        headers=headers,
        files={"images": ("mcb.png", FAKE_PNG, "image/png")},
        data={
            "title": "8-Way MCB Panel Upgrade",
            "trade_tag": "electrician",
            "description": "Approved public summary of 8-way MCB upgrade.",
            "worker_context": "PRIVATE UNREVIEWED WORKER CONTEXT NOTE",
            "skills": '["mcb panel wiring"]',
        },
    ).json()

    p2 = client.post(
        f"/api/workers/{worker['public_id']}/projects",
        headers=headers,
        files={"images": ("inv.png", FAKE_PNG, "image/png")},
        data={
            "title": "Home Inverter Wiring",
            "trade_tag": "electrician",
            "description": "Approved public summary of inverter wiring.",
            "worker_context": "SECOND PRIVATE CONTEXT NOTE",
            "skills": '["inverter installation"]',
        },
    ).json()

    return worker, owner_token, p1, p2


def test_public_profile_available_without_authentication(public_env: dict) -> None:
    client: TestClient = public_env["client"]
    worker, _owner_token, _p1, _p2 = _setup_worker_with_two_projects(client)

    resp = client.get(f"/api/workers/{worker['public_id'].lower()}/public")
    assert resp.status_code == 200
    assert resp.headers.get("cache-control") == "no-cache"
    data = resp.json()
    assert data["public_id"] == worker["public_id"]
    assert data["name"] == "Ramesh Kulkarni"
    assert data["primary_trade"] == "electrician"
    assert data["location"] == "Akurdi"
    assert data["experience_years"] == 8
    assert data["bio"] == "Residential electrical wiring and backup systems."


def test_public_profile_never_exposes_credentials_hashes_client_names_or_internal_context(
    public_env: dict,
) -> None:
    client: TestClient = public_env["client"]
    SessionLocal = public_env["SessionLocal"]
    worker, owner_token, p1, p2 = _setup_worker_with_two_projects(client, show_phone=False)
    headers = {"Authorization": f"Bearer {owner_token}"}

    # Generate verification links for both projects; confirm p1 with client_name
    link1 = client.post(
        f"/api/projects/{p1['public_project_id']}/verification-link",
        headers=headers,
    ).json()
    raw_token1 = link1["verification_url"].rstrip("/").split("/")[-1]
    assert (
        client.post(
            f"/api/verify/{raw_token1}/confirm",
            json={"decision": "confirm", "client_name": "Secret Client Name"},
        ).status_code
        == 200
    )

    link2 = client.post(
        f"/api/projects/{p2['public_project_id']}/verification-link",
        headers=headers,
    ).json()
    raw_token2 = link2["verification_url"].rstrip("/").split("/")[-1]

    with SessionLocal() as db:
        db_worker = db.scalar(
            select(Worker).where(Worker.public_id == worker["public_id"])
        )
        assert db_worker is not None and db_worker.owner_token_hash is not None
        owner_hash = db_worker.owner_token_hash
        ver_hashes = [r.token_hash for r in db.scalars(select(VerificationRequest)).all()]
        assert len(ver_hashes) == 2

    resp = client.get(f"/api/workers/{worker['public_id']}/public")
    assert resp.status_code == 200
    payload = resp.json()
    raw_json = json.dumps(payload)

    # Top-level private/internal keys must not exist
    for forbidden_key in ("id", "owner_access_token", "owner_token_hash", "has_owner_access"):
        assert forbidden_key not in payload

    # Project-level private/internal keys must not exist
    for proj in payload["projects"]:
        assert set(proj.keys()) == {
            "public_project_id",
            "title",
            "trade_tag",
            "skills",
            "description",
            "image_paths",
            "before_image_path",
            "after_image_path",
            "status",
            "ai_assisted",
            "is_demo",
            "submitted_at",
            "confirmed_at",
        }

    # Sensitive values must never appear anywhere in the public response
    for secret in [
        worker["id"],
        owner_token,
        owner_hash,
        raw_token1,
        raw_token2,
        *ver_hashes,
        "Secret Client Name",
        "+919820055555",
        "PRIVATE UNREVIEWED WORKER CONTEXT NOTE",
        "SECOND PRIVATE CONTEXT NOTE",
    ]:
        assert secret not in raw_json

    # Unauthenticated GET /api/workers/{public_id} must also strip worker_context
    unauth_owner_route = client.get(f"/api/workers/{worker['public_id']}").json()
    assert "PRIVATE UNREVIEWED WORKER CONTEXT NOTE" not in json.dumps(unauth_owner_route)


def test_public_phone_opt_in_and_opt_out(public_env: dict) -> None:
    client: TestClient = public_env["client"]
    worker, owner_token, _p1, _p2 = _setup_worker_with_two_projects(client, show_phone=False)

    # Excluded by default
    pub_default = client.get(f"/api/workers/{worker['public_id']}/public").json()
    assert pub_default["show_phone_publicly"] is False
    assert pub_default["phone"] is None

    # Opt in via owner-authenticated PATCH
    patch = client.patch(
        f"/api/workers/{worker['public_id']}",
        headers={"Authorization": f"Bearer {owner_token}"},
        json={"show_phone_publicly": True},
    )
    assert patch.status_code == 200

    pub_opted_in = client.get(f"/api/workers/{worker['public_id']}/public").json()
    assert pub_opted_in["show_phone_publicly"] is True
    assert pub_opted_in["phone"] == "+919820055555"


def test_public_confirmed_and_submitted_project_counts(public_env: dict) -> None:
    client: TestClient = public_env["client"]
    worker, owner_token, p1, p2 = _setup_worker_with_two_projects(client)
    headers = {"Authorization": f"Bearer {owner_token}"}

    # Initially 0 confirmed, 2 submitted
    initial = client.get(f"/api/workers/{worker['public_id']}/public").json()
    assert initial["confirmed_project_count"] == 0
    assert initial["submitted_project_count"] == 2
    assert len(initial["projects"]) == 2

    # Confirm p1 -> 1 confirmed, 1 submitted
    link1 = client.post(
        f"/api/projects/{p1['public_project_id']}/verification-link",
        headers=headers,
    ).json()
    tok1 = link1["verification_url"].rstrip("/").split("/")[-1]
    assert client.post(f"/api/verify/{tok1}/confirm", json={"decision": "confirm"}).status_code == 200

    # Decline p2 -> p2 stays SUBMITTED, so counts stay 1 confirmed and 1 submitted
    link2 = client.post(
        f"/api/projects/{p2['public_project_id']}/verification-link",
        headers=headers,
    ).json()
    tok2 = link2["verification_url"].rstrip("/").split("/")[-1]
    assert client.post(f"/api/verify/{tok2}/confirm", json={"decision": "decline"}).status_code == 200

    after = client.get(f"/api/workers/{worker['public_id']}/public").json()
    assert after["confirmed_project_count"] == 1
    assert after["submitted_project_count"] == 1


def test_missing_worker_public_profile_returns_404(public_env: dict) -> None:
    client: TestClient = public_env["client"]
    resp = client.get("/api/workers/US-9999/public")
    assert resp.status_code == 404
