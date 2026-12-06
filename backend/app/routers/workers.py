from typing import List, Optional

from fastapi import APIRouter, Depends, HTTPException, Request, status
from pydantic import ValidationError
from sqlalchemy import select
from sqlalchemy.orm import Session
from starlette.datastructures import UploadFile

from app.config import settings
from app.database import get_db
from app.dependencies import get_optional_bearer_token, get_required_bearer_token
from app.models import Worker, utc_now
from app.schemas import (
    VoiceExtractRequest,
    VoiceExtractResponse,
    WorkerCreateRequest,
    WorkerCreatedResponse,
    WorkerOwnerResponse,
    WorkerUpdateRequest,
)
from app.services.ai_voice import extract_worker_draft
from app.services.auth import (
    assert_worker_owner,
    generate_capability_token,
    is_worker_owner,
)

router = APIRouter(prefix="/workers", tags=["workers"])

_ALLOWED_AUDIO_PREFIXES = ("audio/", "video/webm", "application/octet-stream")


def _clean_skills(raw_skills: Optional[List[str]]) -> List[str]:
    if not raw_skills:
        return []
    cleaned: List[str] = []
    seen = set()
    for item in raw_skills:
        skill = item.strip()
        key = skill.lower()
        if not skill or key in seen:
            continue
        seen.add(key)
        cleaned.append(skill)
    return cleaned


def _clean_optional_text(value: Optional[str]) -> Optional[str]:
    if value is None:
        return None
    stripped = value.strip()
    return stripped if stripped else None


def _require_non_blank(value: Optional[str], field_name: str) -> str:
    if value is None or not value.strip():
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail=f"Field '{field_name}' cannot be empty.",
        )
    return value.strip()


def _generate_unique_public_id(db: Session) -> str:
    existing_ids = set(db.scalars(select(Worker.public_id)).all())
    max_num = 1005
    for pid in existing_ids:
        if pid.startswith("US-"):
            suffix = pid[3:]
            if suffix.isdigit():
                max_num = max(max_num, int(suffix))
    candidate_num = max_num + 1
    while f"US-{candidate_num}" in existing_ids:
        candidate_num += 1
    return f"US-{candidate_num}"


@router.post("", response_model=WorkerCreatedResponse, status_code=status.HTTP_201_CREATED)
def create_worker(
    payload: WorkerCreateRequest,
    db: Session = Depends(get_db),
) -> WorkerCreatedResponse:
    """Create a worker profile and return its one-time owner access token."""
    name = _require_non_blank(payload.name, "name")
    primary_trade = _require_non_blank(payload.primary_trade, "primary_trade").lower()
    location = _require_non_blank(payload.location, "location")

    raw_owner_token, owner_token_hash = generate_capability_token()

    worker = Worker(
        public_id=_generate_unique_public_id(db),
        name=name,
        phone=_clean_optional_text(payload.phone),
        show_phone_publicly=bool(payload.show_phone_publicly),
        primary_trade=primary_trade,
        skills=_clean_skills(payload.skills),
        experience_years=payload.experience_years,
        location=location,
        daily_rate_inr=payload.daily_rate_inr,
        bio=_clean_optional_text(payload.bio),
        preferred_language=payload.preferred_language,
        owner_token_hash=owner_token_hash,
        is_demo=False,
    )
    db.add(worker)
    db.commit()
    db.refresh(worker)
    owner_view = WorkerOwnerResponse.from_worker(worker, is_owner=True)
    return WorkerCreatedResponse(
        **owner_view.model_dump(),
        owner_access_token=raw_owner_token,
    )


@router.post("/voice-extract", response_model=VoiceExtractResponse)
async def voice_extract(request: Request) -> VoiceExtractResponse:
    """Extract an editable worker profile draft from JSON transcript or multipart audio."""
    content_type = request.headers.get("content-type", "").lower()

    if "multipart/form-data" in content_type:
        form = await request.form()
        raw_transcript = form.get("transcript")
        transcript_text = raw_transcript if isinstance(raw_transcript, str) else None

        raw_lang = form.get("preferred_language")
        preferred_language = (
            raw_lang
            if isinstance(raw_lang, str) and raw_lang in ("en", "hi", "mr")
            else "en"
        )

        audio_bytes: Optional[bytes] = None
        audio_mime: Optional[str] = None
        audio_item = form.get("audio")
        if isinstance(audio_item, UploadFile):
            try:
                audio_mime = (audio_item.content_type or "").lower()
                if audio_mime and not audio_mime.startswith(_ALLOWED_AUDIO_PREFIXES):
                    raise HTTPException(
                        status_code=status.HTTP_400_BAD_REQUEST,
                        detail="Unsupported audio file type.",
                    )
                max_bytes = settings.MAX_UPLOAD_MB * 1024 * 1024
                audio_bytes = await audio_item.read()
                if len(audio_bytes) > max_bytes:
                    raise HTTPException(
                        status_code=413,
                        detail=f"Audio upload exceeds {settings.MAX_UPLOAD_MB} MB limit.",
                    )
            finally:
                await audio_item.close()

        has_transcript = bool(transcript_text and transcript_text.strip())
        has_audio = bool(audio_bytes and len(audio_bytes) > 0)
        if not has_transcript and not has_audio:
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                detail="Provide a spoken transcript or audio recording.",
            )

        return extract_worker_draft(
            transcript=transcript_text,
            preferred_language=preferred_language,
            audio_bytes=audio_bytes if has_audio else None,
            mime_type=audio_mime or "audio/webm",
        )

    try:
        raw_json = await request.json()
    except Exception:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="Invalid JSON payload.",
        )

    try:
        parsed = VoiceExtractRequest.model_validate(raw_json)
    except ValidationError as exc:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail=exc.errors(),
        )

    return extract_worker_draft(
        transcript=parsed.transcript,
        preferred_language=parsed.preferred_language,
    )


@router.get("/{public_id}", response_model=WorkerOwnerResponse)
def get_worker(
    public_id: str,
    optional_token: Optional[str] = Depends(get_optional_bearer_token),
    db: Session = Depends(get_db),
) -> WorkerOwnerResponse:
    """Get worker profile; includes owner-only fields only when authorized."""
    normalized_id = public_id.strip().upper()
    worker = db.scalar(select(Worker).where(Worker.public_id == normalized_id))
    if worker is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Worker '{public_id}' not found.",
        )
    owner_ok = is_worker_owner(worker, optional_token)
    return WorkerOwnerResponse.from_worker(worker, is_owner=owner_ok)


@router.patch("/{public_id}", response_model=WorkerOwnerResponse)
def update_worker(
    public_id: str,
    payload: WorkerUpdateRequest,
    raw_token: str = Depends(get_required_bearer_token),
    db: Session = Depends(get_db),
) -> WorkerOwnerResponse:
    """Update an existing worker profile (requires owner capability token)."""
    normalized_id = public_id.strip().upper()
    worker = db.scalar(select(Worker).where(Worker.public_id == normalized_id))
    if worker is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Worker '{public_id}' not found.",
        )
    assert_worker_owner(worker, raw_token)

    fields_set = payload.model_fields_set

    if "name" in fields_set:
        worker.name = _require_non_blank(payload.name, "name")
    if "primary_trade" in fields_set:
        worker.primary_trade = _require_non_blank(
            payload.primary_trade, "primary_trade"
        ).lower()
    if "location" in fields_set:
        worker.location = _require_non_blank(payload.location, "location")
    if "phone" in fields_set:
        worker.phone = _clean_optional_text(payload.phone)
    if "show_phone_publicly" in fields_set and payload.show_phone_publicly is not None:
        worker.show_phone_publicly = payload.show_phone_publicly
    if "skills" in fields_set:
        worker.skills = _clean_skills(payload.skills)
    if "experience_years" in fields_set:
        worker.experience_years = payload.experience_years
    if "daily_rate_inr" in fields_set:
        worker.daily_rate_inr = payload.daily_rate_inr
    if "bio" in fields_set:
        worker.bio = _clean_optional_text(payload.bio)
    if "preferred_language" in fields_set and payload.preferred_language is not None:
        worker.preferred_language = payload.preferred_language

    worker.updated_at = utc_now()
    db.commit()
    db.refresh(worker)
    return WorkerOwnerResponse.from_worker(worker, is_owner=True)
