from concurrent.futures import ThreadPoolExecutor
from datetime import timedelta
import json
from pathlib import Path
from typing import Generator, Tuple

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine, func, select
from sqlalchemy.orm import Session, sessionmaker

from app.config import settings
from app.database import Base, get_db
from app.main import app
from app.models import (
    PortfolioProject,
    VerificationEvent,
    VerificationRequest,
    Worker,
    utc_now,
)
from seed import seed_demo_data

FAKE_PNG = b"\x89PNG\r\n\x1a\n\x00\x00\x00\rIHDR" + b"\x00" * 24


@pytest.fixture()
def verify_env(
    tmp_path: Path,
    monkeypatch: pytest.MonkeyPatch,
) -> Generator[dict, None, None]:
    db_file = tmp_path / "phase3_test.db"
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
        yield {"client": client, "SessionLocal": TestingSessionLocal, "engine": engine}
    finally:
        app.dependency_overrides.clear()
        engine.dispose()


def _create_worker_and_project(
    client: TestClient,
    name: str = "Ramesh Kulkarni",
    title: str = "8-Way MCB Panel Replacement",
) -> Tuple[dict, dict, str]:
    w_resp = client.post(
        "/api/workers",
        json={
            "name": name,
            "phone": "+919820012345",
            "show_phone_publicly": False,
            "primary_trade": "electrician",
            "skills": ["mcb panel wiring"],
            "location": "Akurdi",
            "preferred_language": "en",
        },
    )
    assert w_resp.status_code == 201
    worker = w_resp.json()
    token = worker["owner_access_token"]
    headers = {"Authorization": f"Bearer {token}"}

    p_resp = client.post(
        f"/api/workers/{worker['public_id']}/projects",
        headers=headers,
        data={
            "title": title,
            "trade_tag": "electrician",
            "description": "Replaced old fuse box with 8-way MCB panel.",
            "worker_context": "2BHK main distribution board upgrade",
        },
        files=[("images", ("mcb.png", FAKE_PNG, "image/png"))],
    )
    assert p_resp.status_code == 201
    return worker, p_resp.json(), token


def _extract_raw_token(verification_url: str) -> str:
    return verification_url.rstrip("/").split("/")[-1]


def test_invalid_verification_token_returns_404(verify_env: dict) -> None:
    client: TestClient = verify_env["client"]

    get_resp = client.get("/api/verify/not-a-real-token-12345")
    assert get_resp.status_code == 404

    post_resp = client.post(
        "/api/verify/not-a-real-token-12345/confirm",
        json={"decision": "confirm", "client_name": "Sunil"},
    )
    assert post_resp.status_code == 404


def test_expired_verification_token_cannot_confirm_and_creates_no_event(
    verify_env: dict,
) -> None:
    client: TestClient = verify_env["client"]
    SessionLocal = verify_env["SessionLocal"]
    _worker, project, token = _create_worker_and_project(client)

    link_resp = client.post(
        f"/api/projects/{project['public_project_id']}/verification-link",
        headers={"Authorization": f"Bearer {token}"},
    )
    assert link_resp.status_code == 200
    raw_token = _extract_raw_token(link_resp.json()["verification_url"])

    with SessionLocal() as db:
        req = db.scalar(select(VerificationRequest))
        assert req is not None
        req.expires_at = utc_now() - timedelta(minutes=5)
        db.commit()

    ctx = client.get(f"/api/verify/{raw_token}")
    assert ctx.status_code == 200
    assert ctx.json()["is_expired"] is True
    assert ctx.json()["can_confirm"] is False
    assert ctx.json()["state_reason"] == "expired"

    confirm = client.post(
        f"/api/verify/{raw_token}/confirm",
        json={"decision": "confirm", "client_name": "Sunil"},
    )
    assert confirm.status_code == 410

    with SessionLocal() as db:
        assert db.scalar(select(func.count()).select_from(VerificationEvent)) == 0
        stored_proj = db.scalar(
            select(PortfolioProject).where(
                PortfolioProject.public_project_id == project["public_project_id"]
            )
        )
        assert stored_proj is not None
        assert stored_proj.status == "SUBMITTED"


def test_token_reuse_and_double_confirmation_blocked(verify_env: dict) -> None:
    client: TestClient = verify_env["client"]
    SessionLocal = verify_env["SessionLocal"]
    worker, project, token = _create_worker_and_project(client)
    headers = {"Authorization": f"Bearer {token}"}

    link_resp = client.post(
        f"/api/projects/{project['public_project_id']}/verification-link",
        headers=headers,
    )
    assert link_resp.status_code == 200
    raw_token = _extract_raw_token(link_resp.json()["verification_url"])

    first = client.post(
        f"/api/verify/{raw_token}/confirm",
        json={"decision": "confirm", "client_name": "Anita Joshi"},
    )
    assert first.status_code == 200
    first_data = first.json()
    assert first_data["status"] == "CLIENT_CONFIRMED"
    assert first_data["decision_recorded"] == "CLIENT_CONFIRMED"
    assert first_data["confirmed_at"] is not None

    # Second use of the same token fails with 409 Conflict
    second = client.post(
        f"/api/verify/{raw_token}/confirm",
        json={"decision": "confirm", "client_name": "Anita Joshi"},
    )
    assert second.status_code == 409

    # Trying to generate another verification link on an already-confirmed project fails
    regen = client.post(
        f"/api/projects/{project['public_project_id']}/verification-link",
        headers=headers,
    )
    assert regen.status_code == 409

    # Public/owner view reflects 1 confirmed project and exact verification event count == 1
    worker_view = client.get(f"/api/workers/{worker['public_id']}").json()
    assert worker_view["confirmed_project_count"] == 1
    assert worker_view["projects"][0]["status"] == "CLIENT_CONFIRMED"

    with SessionLocal() as db:
        events = db.scalars(select(VerificationEvent)).all()
        assert len(events) == 1
        assert events[0].event_type == "CLIENT_CONFIRMED"
        assert events[0].client_name == "Anita Joshi"
        assert events[0].source == "public_verification_link"


def test_replacement_link_invalidates_previous_token(verify_env: dict) -> None:
    client: TestClient = verify_env["client"]
    SessionLocal = verify_env["SessionLocal"]
    _worker, project, token = _create_worker_and_project(client)
    headers = {"Authorization": f"Bearer {token}"}

    first_link = client.post(
        f"/api/projects/{project['public_project_id']}/verification-link",
        headers=headers,
    ).json()
    old_token = _extract_raw_token(first_link["verification_url"])

    second_link = client.post(
        f"/api/projects/{project['public_project_id']}/verification-link",
        headers=headers,
    ).json()
    new_token = _extract_raw_token(second_link["verification_url"])

    assert old_token != new_token
    assert client.get(f"/api/verify/{old_token}").status_code == 404
    assert (
        client.post(f"/api/verify/{old_token}/confirm", json={"decision": "confirm"}).status_code
        == 404
    )

    assert client.get(f"/api/verify/{new_token}").status_code == 200
    assert (
        client.post(f"/api/verify/{new_token}/confirm", json={"decision": "confirm"}).status_code
        == 200
    )

    with SessionLocal() as db:
        assert db.scalar(select(func.count()).select_from(VerificationRequest)) == 1
        assert db.scalar(select(func.count()).select_from(VerificationEvent)) == 1


def test_cross_project_token_misuse_and_unauthorized_access(verify_env: dict) -> None:
    client: TestClient = verify_env["client"]
    SessionLocal = verify_env["SessionLocal"]

    worker_a, proj_a, token_a = _create_worker_and_project(
        client, name="Ramesh", title="Project A"
    )
    worker_b, proj_b, token_b = _create_worker_and_project(
        client, name="Santosh", title="Project B"
    )

    # Unauthorized mutations without Bearer token -> 401
    assert (
        client.patch(
            f"/api/workers/{worker_a['public_id']}", json={"location": "Nigdi"}
        ).status_code
        == 401
    )
    assert (
        client.post(
            f"/api/workers/{worker_a['public_id']}/projects",
            data={"title": "X", "trade_tag": "electrician", "description": "Y"},
            files=[("images", ("x.png", FAKE_PNG, "image/png"))],
        ).status_code
        == 401
    )
    assert (
        client.post(
            f"/api/projects/{proj_a['public_project_id']}/verification-link"
        ).status_code
        == 401
    )

    # Worker B cannot mutate Worker A or generate verification link for Project A -> 403
    headers_b = {"Authorization": f"Bearer {token_b}"}
    assert (
        client.patch(
            f"/api/workers/{worker_a['public_id']}",
            headers=headers_b,
            json={"location": "Wakad"},
        ).status_code
        == 403
    )
    assert (
        client.post(
            f"/api/workers/{worker_a['public_id']}/projects",
            headers=headers_b,
            data={"title": "X", "trade_tag": "electrician", "description": "Y"},
            files=[("images", ("x.png", FAKE_PNG, "image/png"))],
        ).status_code
        == 403
    )
    assert (
        client.post(
            f"/api/projects/{proj_a['public_project_id']}/verification-link",
            headers=headers_b,
        ).status_code
        == 403
    )

    # Token generated for Project A only confirms Project A; Project B stays SUBMITTED
    link_a = client.post(
        f"/api/projects/{proj_a['public_project_id']}/verification-link",
        headers={"Authorization": f"Bearer {token_a}"},
    ).json()
    raw_a = _extract_raw_token(link_a["verification_url"])
    ctx_a = client.get(f"/api/verify/{raw_a}").json()
    assert ctx_a["public_project_id"] == proj_a["public_project_id"]
    assert client.post(f"/api/verify/{raw_a}/confirm", json={"decision": "confirm"}).status_code == 200

    b_projects = client.get(f"/api/workers/{worker_b['public_id']}/projects").json()
    assert b_projects[0]["status"] == "SUBMITTED"

    # Seeded demo workers/projects remain read-only for any caller
    with SessionLocal() as db:
        seed_demo_data(db)
    assert (
        client.patch(
            "/api/workers/US-1001",
            headers={"Authorization": f"Bearer {token_a}"},
            json={"location": "Wakad"},
        ).status_code
        == 403
    )
    assert (
        client.post(
            "/api/projects/PRJ-1003/verification-link",
            headers={"Authorization": f"Bearer {token_a}"},
        ).status_code
        == 403
    )


def test_concurrent_confirmation_attempts_record_single_event(verify_env: dict) -> None:
    client: TestClient = verify_env["client"]
    SessionLocal = verify_env["SessionLocal"]
    _worker, project, token = _create_worker_and_project(client)

    link = client.post(
        f"/api/projects/{project['public_project_id']}/verification-link",
        headers={"Authorization": f"Bearer {token}"},
    ).json()
    raw_token = _extract_raw_token(link["verification_url"])

    def attempt_confirm(idx: int) -> int:
        resp = client.post(
            f"/api/verify/{raw_token}/confirm",
            json={"decision": "confirm", "client_name": f"Client-{idx}"},
        )
        return resp.status_code

    with ThreadPoolExecutor(max_workers=2) as pool:
        statuses = list(pool.map(attempt_confirm, [1, 2]))

    assert sorted(statuses) == [200, 409]

    with SessionLocal() as db:
        assert db.scalar(select(func.count()).select_from(VerificationEvent)) == 1
        proj = db.scalar(
            select(PortfolioProject).where(
                PortfolioProject.public_project_id == project["public_project_id"]
            )
        )
        assert proj is not None
        assert proj.status == "CLIENT_CONFIRMED"


def test_client_decline_leaves_project_submitted_and_allows_replacement_link(
    verify_env: dict,
) -> None:
    client: TestClient = verify_env["client"]
    SessionLocal = verify_env["SessionLocal"]
    _worker, project, token = _create_worker_and_project(client)
    headers = {"Authorization": f"Bearer {token}"}

    link1 = client.post(
        f"/api/projects/{project['public_project_id']}/verification-link",
        headers=headers,
    ).json()
    raw1 = _extract_raw_token(link1["verification_url"])

    decline_resp = client.post(
        f"/api/verify/{raw1}/confirm",
        json={"decision": "decline", "client_name": "Skeptical Client"},
    )
    assert decline_resp.status_code == 200
    dec_data = decline_resp.json()
    assert dec_data["status"] == "SUBMITTED"
    assert dec_data["decision_recorded"] == "CLIENT_DECLINED"
    assert dec_data["confirmed_at"] is None

    # Consumed token cannot be reused
    assert (
        client.post(f"/api/verify/{raw1}/confirm", json={"decision": "confirm"}).status_code
        == 409
    )

    with SessionLocal() as db:
        events = db.scalars(select(VerificationEvent)).all()
        assert len(events) == 1
        assert events[0].event_type == "CLIENT_DECLINED"
        proj = db.scalar(
            select(PortfolioProject).where(
                PortfolioProject.public_project_id == project["public_project_id"]
            )
        )
        assert proj is not None
        assert proj.status == "SUBMITTED"
        assert proj.confirmed_at is None

    # Owner summary shows declined state, and worker can issue a replacement link
    owner_projects = client.get(
        f"/api/workers/{_worker['public_id']}/projects", headers=headers
    ).json()
    assert owner_projects[0]["verification_summary"]["state"] == "declined"

    link2 = client.post(
        f"/api/projects/{project['public_project_id']}/verification-link",
        headers=headers,
    )
    assert link2.status_code == 200


def test_privacy_headers_and_no_secret_leakage(verify_env: dict) -> None:
    client: TestClient = verify_env["client"]
    SessionLocal = verify_env["SessionLocal"]
    worker, project, owner_token = _create_worker_and_project(client)
    headers = {"Authorization": f"Bearer {owner_token}"}

    link_resp = client.post(
        f"/api/projects/{project['public_project_id']}/verification-link",
        headers=headers,
    )
    assert link_resp.status_code == 200
    assert "no-store" in link_resp.headers.get("cache-control", "")
    assert link_resp.headers.get("referrer-policy") == "no-referrer"

    raw_verify_token = _extract_raw_token(link_resp.json()["verification_url"])

    with SessionLocal() as db:
        db_worker = db.scalar(
            select(Worker).where(Worker.public_id == worker["public_id"])
        )
        db_req = db.scalar(select(VerificationRequest))
        assert db_worker is not None and db_worker.owner_token_hash is not None
        assert db_req is not None and db_req.token_hash is not None
        owner_hash = db_worker.owner_token_hash
        verify_hash = db_req.token_hash

    # Unauthenticated worker & project reads must never leak private fields, tokens, or hashes
    unauth_worker = client.get(f"/api/workers/{worker['public_id']}")
    assert unauth_worker.status_code == 200
    unauth_json = json.dumps(unauth_worker.json())
    assert unauth_worker.json()["has_owner_access"] is False
    assert unauth_worker.json()["phone"] is None
    assert unauth_worker.json()["id"] is None
    assert owner_token not in unauth_json
    assert owner_hash not in unauth_json
    assert raw_verify_token not in unauth_json
    assert verify_hash not in unauth_json

    # Authenticated worker read must also never re-expose raw tokens or hashes
    auth_worker_json = json.dumps(
        client.get(f"/api/workers/{worker['public_id']}", headers=headers).json()
    )
    assert owner_token not in auth_worker_json
    assert owner_hash not in auth_worker_json
    assert raw_verify_token not in auth_worker_json
    assert verify_hash not in auth_worker_json

    # Public /verify/{token} endpoint must expose minimal context + strict security headers
    verify_ctx = client.get(f"/api/verify/{raw_verify_token}")
    assert verify_ctx.status_code == 200
    assert "no-store" in verify_ctx.headers.get("cache-control", "")
    assert verify_ctx.headers.get("referrer-policy") == "no-referrer"
    ctx_json = json.dumps(verify_ctx.json())
    assert "+919820012345" not in ctx_json
    assert owner_token not in ctx_json
    assert owner_hash not in ctx_json
    assert verify_hash not in ctx_json
