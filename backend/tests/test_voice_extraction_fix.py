from pathlib import Path
from typing import Generator

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import Session, sessionmaker

from app.config import settings
from app.database import Base, get_db
from app.main import app
from app.services.ai_voice import _GeminiVoiceOutput


@pytest.fixture()
def client(tmp_path: Path) -> Generator[TestClient, None, None]:
    db_file = tmp_path / "test_voice_fix.db"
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


def test_english_worker_intro_with_mocked_gemini(
    client: TestClient,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    monkeypatch.setattr(settings, "GEMINI_API_KEY", "fake-test-key")

    def fake_gemini(*_args, **_kwargs) -> _GeminiVoiceOutput:
        return _GeminiVoiceOutput(
            transcript="My name is Arjun Deshmukh. I am an electrician in Akurdi with 7 years of experience in inverter installation and MCB panel wiring.",
            name="Arjun Deshmukh",
            primary_trade="Electrician",
            skills=["inverter installation", "MCB panel wiring"],
            experience_years=7,
            location="Akurdi",
            daily_rate_inr=None,
            bio="Electrician based in Akurdi with 7 years of experience in inverter installation and MCB panel wiring.",
            spoken_languages=["English"],
        )

    monkeypatch.setattr("app.services.ai_voice._extract_with_gemini", fake_gemini)

    resp = client.post(
        "/api/workers/voice-extract",
        json={
            "transcript": "My name is Arjun Deshmukh. I am an electrician in Akurdi with 7 years of experience in inverter installation and MCB panel wiring.",
            "preferred_language": "en",
        },
    )
    assert resp.status_code == 200
    data = resp.json()
    assert data["fallback_used"] is False
    assert data["notice"] is None
    assert data["draft"]["name"] == "Arjun Deshmukh"
    assert data["draft"]["primary_trade"] == "electrician"
    assert data["draft"]["experience_years"] == 7
    assert data["draft"]["location"] == "Akurdi"
    assert data["draft"]["skills"] == ["inverter installation", "mcb panel wiring"]
    assert data["draft"]["spoken_languages"] == ["English"]
    assert data["missing_fields"] == []


def test_hindi_worker_intro_fallback_and_missing_key(
    client: TestClient,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    monkeypatch.setattr(settings, "GEMINI_API_KEY", "")
    transcript = "नमस्ते, मेरा नाम सुरेश है। मैं 6 साल से प्लंबर का काम करता हूँ। मैं वाकड में रहता हूँ। मुझे पाइप रिपेयर और नल फिटिंग आती है।"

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
    assert data["draft"]["location"] == "Wakad"
    assert "pipe repair" in data["draft"]["skills"]
    assert "tap replacement" in data["draft"]["skills"]


def test_marathi_worker_intro_fallback(
    client: TestClient,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    monkeypatch.setattr(settings, "GEMINI_API_KEY", "")
    transcript = "नमस्कार, माझं नाव सुनील आहे. मी प्लंबर आहे. मला दहा वर्षांचा अनुभव आहे. मी आकुर्डीमध्ये राहतो. मला पाईप दुरुस्ती आणि नळ बसवणे येते. मी मराठी बोलतो."

    resp = client.post(
        "/api/workers/voice-extract",
        json={"transcript": transcript, "preferred_language": "mr"},
    )
    assert resp.status_code == 200
    data = resp.json()
    assert data["fallback_used"] is True
    assert data["draft"]["name"] == "सुनील"
    assert data["draft"]["primary_trade"] == "plumber"
    assert data["draft"]["experience_years"] == 10
    assert data["draft"]["location"] == "Akurdi"
    assert set(data["draft"]["skills"]) >= {"pipe repair", "tap replacement"}
    assert data["draft"]["spoken_languages"] == ["Marathi"]


def test_mixed_hinglish_intro_multiple_skills_and_languages_fallback(
    client: TestClient,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    monkeypatch.setattr(settings, "GEMINI_API_KEY", "")
    transcript = (
        "Namaskar, mera naam Ramesh hai. Main pichle 8 saal se electrician ka kaam kar raha hoon. "
        "Main Nigdi mein rehta hoon. Mujhe wiring, switchboard repair aur MCB installation aata hai. "
        "Main Hindi aur Marathi bolta hoon."
    )

    resp = client.post(
        "/api/workers/voice-extract",
        json={"transcript": transcript, "preferred_language": "hi"},
    )
    assert resp.status_code == 200
    data = resp.json()
    assert data["fallback_used"] is True
    assert data["transcript"] == transcript
    draft = data["draft"]
    assert draft["name"] == "Ramesh"
    assert draft["primary_trade"] == "electrician"
    assert draft["experience_years"] == 8
    assert draft["location"] == "Nigdi"
    assert set(draft["skills"]) == {"wiring", "switchboard repair", "mcb installation"}
    assert draft["spoken_languages"] == ["Hindi", "Marathi"]
    assert data["missing_fields"] == []


def test_missing_experience_and_missing_locality_not_invented(
    client: TestClient,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    monkeypatch.setattr(settings, "GEMINI_API_KEY", "fake-test-key")

    def fake_gemini(*_args, **_kwargs) -> _GeminiVoiceOutput:
        # Simulate Gemini attempting to hallucinate experience and locality not in transcript
        return _GeminiVoiceOutput(
            transcript="Mera naam Kavita hai. Main electrician hoon aur switchboard repair karti hoon.",
            name="Kavita",
            primary_trade="electrician",
            skills=["switchboard repair"],
            experience_years=5,  # Hallucinated — no number in transcript!
            location="Pune",  # Hallucinated — not in transcript!
            daily_rate_inr=900,  # Hallucinated!
            bio="Electrician specializing in switchboard repair.",
            spoken_languages=[],
        )

    monkeypatch.setattr("app.services.ai_voice._extract_with_gemini", fake_gemini)

    resp = client.post(
        "/api/workers/voice-extract",
        json={
            "transcript": "Mera naam Kavita hai. Main electrician hoon aur switchboard repair karti hoon.",
            "preferred_language": "hi",
        },
    )
    assert resp.status_code == 200
    data = resp.json()
    assert data["fallback_used"] is False
    assert data["draft"]["name"] == "Kavita"
    assert data["draft"]["experience_years"] is None
    assert data["draft"]["location"] is None
    assert data["draft"]["daily_rate_inr"] is None
    assert "experience_years" in data["missing_fields"]
    assert "location" in data["missing_fields"]


def test_invalid_gemini_response_falls_back_safely(
    client: TestClient,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    monkeypatch.setattr(settings, "GEMINI_API_KEY", "fake-test-key")

    def fake_invalid_gemini(*_args, **_kwargs):
        raise ValueError("Invalid JSON returned by Gemini")

    monkeypatch.setattr("app.services.ai_voice._extract_with_gemini", fake_invalid_gemini)

    transcript = "My name is Mahesh. I am a carpenter in Ravet doing door fitting and wardrobe carpentry."
    resp = client.post(
        "/api/workers/voice-extract",
        json={"transcript": transcript, "preferred_language": "en"},
    )
    assert resp.status_code == 200
    data = resp.json()
    assert data["fallback_used"] is True
    assert data["transcript"] == transcript
    assert data["draft"]["name"] == "Mahesh"
    assert data["draft"]["primary_trade"] == "carpenter"
    assert data["draft"]["location"] == "Ravet"
    assert set(data["draft"]["skills"]) == {"door fitting", "wardrobe carpentry"}
    assert "temporarily unavailable" in (data["notice"] or "").lower()


def test_gemini_timeout_falls_back_safely(
    client: TestClient,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    monkeypatch.setattr(settings, "GEMINI_API_KEY", "fake-test-key")

    def fake_timeout(*_args, **_kwargs):
        raise TimeoutError("Gemini API timed out")

    monkeypatch.setattr("app.services.ai_voice._extract_with_gemini", fake_timeout)

    transcript = "Mera naam Deepak hai. Main 4 saal se painter hoon, Wakad mein rehta hoon."
    resp = client.post(
        "/api/workers/voice-extract",
        json={"transcript": transcript, "preferred_language": "hi"},
    )
    assert resp.status_code == 200
    data = resp.json()
    assert data["fallback_used"] is True
    assert data["draft"]["name"] == "Deepak"
    assert data["draft"]["primary_trade"] == "painter"
    assert data["draft"]["experience_years"] == 4
    assert data["draft"]["location"] == "Wakad"
    assert data["draft"]["skills"] == []
    assert "skills" in data["missing_fields"]
