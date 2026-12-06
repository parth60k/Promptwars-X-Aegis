from pathlib import Path
from typing import Generator

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine, func, select
from sqlalchemy.orm import Session, sessionmaker

from app.config import settings
from app.database import Base, get_db
from app.main import app
from app.models import Worker
from app.schemas import WorkerProfileDraft
from app.services.ai_voice import _enforce_transcript_grounding


@pytest.fixture()
def client(tmp_path: Path) -> Generator[TestClient, None, None]:
    db_file = tmp_path / "phase1_test.db"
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
        yield TestClient(app)
    finally:
        app.dependency_overrides.clear()
        engine.dispose()


def test_create_get_and_update_worker_preserves_optional_nulls(client: TestClient) -> None:
    create_payload = {
        "name": "Suresh Kale",
        "primary_trade": "Electrician",
        "skills": ["inverter installation", "mcb panel wiring", "inverter installation"],
        "experience_years": None,
        "location": "Akurdi",
        "daily_rate_inr": None,
        "show_phone_publicly": False,
        "preferred_language": "mr",
    }
    create_resp = client.post("/api/workers", json=create_payload)
    assert create_resp.status_code == 201
    created = create_resp.json()

    assert created["public_id"].startswith("US-")
    assert created["name"] == "Suresh Kale"
    assert created["primary_trade"] == "electrician"
    assert created["skills"] == ["inverter installation", "mcb panel wiring"]
    assert created["experience_years"] is None
    assert created["daily_rate_inr"] is None
    assert created["show_phone_publicly"] is False
    assert created["is_demo"] is False
    assert created["confirmed_project_count"] == 0
    assert created["has_owner_access"] is True
    owner_headers = {"Authorization": f"Bearer {created['owner_access_token']}"}

    public_id = created["public_id"]

    get_resp = client.get(f"/api/workers/{public_id.lower()}", headers=owner_headers)
    assert get_resp.status_code == 200
    assert get_resp.json()["public_id"] == public_id
    assert get_resp.json()["has_owner_access"] is True

    # Update rate and bio, then explicitly clear daily_rate_inr back to None
    patch_resp = client.patch(
        f"/api/workers/{public_id}",
        headers=owner_headers,
        json={"daily_rate_inr": 950, "bio": "Domestic wiring specialist"},
    )
    assert patch_resp.status_code == 200
    assert patch_resp.json()["daily_rate_inr"] == 950
    assert patch_resp.json()["bio"] == "Domestic wiring specialist"

    clear_resp = client.patch(
        f"/api/workers/{public_id}",
        headers=owner_headers,
        json={"daily_rate_inr": None},
    )
    assert clear_resp.status_code == 200
    assert clear_resp.json()["daily_rate_inr"] is None


def test_get_and_patch_missing_worker_returns_404(client: TestClient) -> None:
    assert client.get("/api/workers/US-9999").status_code == 404
    assert (
        client.patch(
            "/api/workers/US-9999",
            headers={"Authorization": "Bearer any-token"},
            json={"location": "Nigdi"},
        ).status_code
        == 404
    )


def test_voice_extract_does_not_invent_skills_or_save_to_db(
    client: TestClient,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    monkeypatch.setattr(settings, "GEMINI_API_KEY", "")

    resp = client.post(
        "/api/workers/voice-extract",
        json={
            "transcript": "My name is Ramesh. I am an electrician with eight years of experience in Akurdi.",
            "preferred_language": "en",
        },
    )
    assert resp.status_code == 200
    data = resp.json()
    draft = data["draft"]

    assert draft["name"] == "Ramesh"
    assert draft["primary_trade"] == "electrician"
    assert draft["experience_years"] == 8
    assert draft["location"] == "Akurdi"
    assert draft["skills"] == []
    assert draft["daily_rate_inr"] is None
    assert "skills" in data["missing_fields"]
    assert data["needs_review"] is True
    assert data["fallback_used"] is True

    # Ensure voice extraction did not persist a Worker row
    override = app.dependency_overrides[get_db]
    db = next(override())
    try:
        count = db.scalar(select(func.count()).select_from(Worker))
        assert count == 0
    finally:
        db.close()


def test_voice_extract_ai_timeout_uses_fallback_and_keeps_transcript(
    client: TestClient,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    monkeypatch.setattr(settings, "GEMINI_API_KEY", "test-key-not-used-live")

    def fake_gemini(*_args, **_kwargs):
        raise TimeoutError("Gemini request timed out")

    monkeypatch.setattr("app.services.ai_voice._extract_with_gemini", fake_gemini)

    transcript = "मेरा नाम सुरेश है। मैं प्लंबर हूँ, ६ साल का अनुभव है, निगडी में काम करता हूँ।"
    resp = client.post(
        "/api/workers/voice-extract",
        json={"transcript": transcript, "preferred_language": "hi"},
    )
    assert resp.status_code == 200
    data = resp.json()
    assert data["fallback_used"] is True
    assert data["transcript"] == transcript
    assert data["draft"]["name"] == "सुरेश"
    assert data["draft"]["primary_trade"] == "plumber"
    assert data["draft"]["experience_years"] == 6
    assert data["draft"]["location"] == "Nigdi"
    assert data["draft"]["skills"] == []


def test_enforce_transcript_grounding_strips_hallucinated_numbers_and_trade_skill() -> None:
    hallucinated = WorkerProfileDraft(
        name="Ramesh",
        primary_trade="electrician",
        skills=["electrician", "mcb panel wiring"],
        experience_years=10,
        daily_rate_inr=1200,
        location="Akurdi",
        preferred_language="en",
    )
    grounded = _enforce_transcript_grounding(
        hallucinated,
        "I am Ramesh, an electrician in Akurdi doing MCB panel wiring.",
    )
    assert grounded.experience_years is None
    assert grounded.daily_rate_inr is None
    assert grounded.skills == ["mcb panel wiring"]


def test_voice_extract_multipart_audio_validation_and_fallback(
    client: TestClient,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    monkeypatch.setattr(settings, "GEMINI_API_KEY", "")

    # Valid audio upload without transcript triggers safe fallback
    ok_resp = client.post(
        "/api/workers/voice-extract",
        files={"audio": ("intro.webm", b"fake-webm-bytes", "audio/webm")},
        data={"preferred_language": "mr"},
    )
    assert ok_resp.status_code == 200
    ok_data = ok_resp.json()
    assert ok_data["fallback_used"] is True
    assert ok_data["draft"]["preferred_language"] == "mr"
    assert ok_data["draft"]["skills"] == []

    # Unsupported file type is rejected
    bad_type = client.post(
        "/api/workers/voice-extract",
        files={"audio": ("doc.pdf", b"%PDF-1.4", "application/pdf")},
        data={"preferred_language": "en"},
    )
    assert bad_type.status_code == 400

    # Oversized upload is rejected
    monkeypatch.setattr(settings, "MAX_UPLOAD_MB", 1)
    too_large = client.post(
        "/api/workers/voice-extract",
        files={"audio": ("huge.webm", b"a" * (1024 * 1024 + 10), "audio/webm")},
    )
    assert too_large.status_code == 413
