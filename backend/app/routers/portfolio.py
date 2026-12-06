import json
from pathlib import Path
from typing import List, Optional

from fastapi import APIRouter, Depends, File, Form, HTTPException, UploadFile, status
from sqlalchemy import or_, select
from sqlalchemy.orm import Session, selectinload
from starlette.concurrency import run_in_threadpool

from app.database import get_db
from app.dependencies import get_optional_bearer_token, get_required_bearer_token
from app.models import PortfolioProject, ProjectStatus, Worker
from app.routers._utils import clean_optional_text, dedupe_clean_skills, require_non_blank
from app.schemas import (
    MetadataSuggestionResponse,
    ProjectOwnerResponse,
    VerificationLinkResponse,
)
from app.services.ai_vision import (
    suggest_project_metadata,
    suggest_project_metadata_from_bytes,
)
from app.services.auth import assert_worker_owner, is_worker_owner
from app.services.storage import (
    resolve_stored_upload_url,
    save_validated_image,
    validate_upload_image,
)
from app.services.verification import create_verification_link

router = APIRouter(tags=["portfolio"])

_MAX_PROJECT_IMAGES = 6


def _parse_skills_field(raw_skills: Optional[List[str]]) -> List[str]:
    if not raw_skills:
        return []

    tokens: List[str] = []
    for entry in raw_skills:
        text = entry.strip()
        if not text:
            continue
        if text.startswith("["):
            try:
                parsed = json.loads(text)
                if isinstance(parsed, list):
                    for item in parsed:
                        if isinstance(item, str) and item.strip():
                            tokens.append(item.strip())
                    continue
            except json.JSONDecodeError:
                pass
        for part in text.split(","):
            if part.strip():
                tokens.append(part.strip())

    return dedupe_clean_skills(tokens, max_len=80)


def _generate_unique_public_project_id(db: Session) -> str:
    existing_ids = set(db.scalars(select(PortfolioProject.public_project_id)).all())
    max_num = 6000
    for pid in existing_ids:
        if pid.startswith("PRJ-"):
            suffix = pid[4:]
            if suffix.isdigit():
                max_num = max(max_num, int(suffix))
    candidate = max_num + 1
    while f"PRJ-{candidate}" in existing_ids:
        candidate += 1
    return f"PRJ-{candidate}"


@router.post(
    "/workers/{public_id}/projects",
    response_model=ProjectOwnerResponse,
    status_code=status.HTTP_201_CREATED,
)
async def create_project(
    public_id: str,
    title: str = Form(...),
    trade_tag: str = Form(...),
    description: str = Form(...),
    skills: Optional[List[str]] = Form(default=None),
    worker_context: Optional[str] = Form(default=None),
    ai_assisted: bool = Form(default=False),
    images: List[UploadFile] = File(...),
    before_image: Optional[UploadFile] = File(default=None),
    after_image: Optional[UploadFile] = File(default=None),
    raw_token: str = Depends(get_required_bearer_token),
    db: Session = Depends(get_db),
) -> ProjectOwnerResponse:
    """Upload completed-work photos and save a SUBMITTED project (requires worker owner token)."""
    normalized_worker_id = public_id.strip().upper()
    worker = db.scalar(select(Worker).where(Worker.public_id == normalized_worker_id))
    if worker is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Worker '{public_id}' not found.",
        )
    assert_worker_owner(worker, raw_token)

    clean_title = require_non_blank(title, "title", max_len=200)
    clean_trade = require_non_blank(trade_tag, "trade_tag", max_len=80).lower()
    clean_description = require_non_blank(description, "description", max_len=1500)
    clean_context = clean_optional_text(worker_context, max_len=1500)
    clean_skills = _parse_skills_field(skills)

    if not images or len(images) > _MAX_PROJECT_IMAGES:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Upload between 1 and {_MAX_PROJECT_IMAGES} project photos.",
        )

    # Validate all image payloads in memory before writing any file to disk
    validated_main = []
    for image in images:
        validated_main.append(await validate_upload_image(image))

    validated_before = None
    if before_image is not None and (before_image.filename or "").strip():
        validated_before = await validate_upload_image(before_image)
    elif before_image is not None:
        await before_image.close()

    validated_after = None
    if after_image is not None and (after_image.filename or "").strip():
        validated_after = await validate_upload_image(after_image)
    elif after_image is not None:
        await after_image.close()

    written_paths: List[Path] = []
    try:
        image_urls: List[str] = []
        for img_bytes, _mime, ext in validated_main:
            url_path, disk_path = save_validated_image(img_bytes, ext)
            image_urls.append(url_path)
            written_paths.append(disk_path)

        before_url: Optional[str] = None
        if validated_before is not None:
            before_url, disk_path = save_validated_image(
                validated_before[0], validated_before[2]
            )
            written_paths.append(disk_path)

        after_url: Optional[str] = None
        if validated_after is not None:
            after_url, disk_path = save_validated_image(
                validated_after[0], validated_after[2]
            )
            written_paths.append(disk_path)

        project = PortfolioProject(
            public_project_id=_generate_unique_public_project_id(db),
            worker_id=worker.id,
            title=clean_title,
            trade_tag=clean_trade,
            skills=clean_skills,
            description=clean_description,
            worker_context=clean_context,
            image_paths=image_urls,
            before_image_path=before_url,
            after_image_path=after_url,
            status=ProjectStatus.SUBMITTED.value,
            ai_assisted=bool(ai_assisted),
            is_demo=False,
            confirmed_at=None,
            client_name=None,
        )
        db.add(project)
        db.commit()
        db.refresh(project)
        return ProjectOwnerResponse.from_project(project, is_owner=True)
    except Exception:
        db.rollback()
        for path in written_paths:
            path.unlink(missing_ok=True)
        raise


@router.get("/workers/{public_id}/projects", response_model=List[ProjectOwnerResponse])
def list_worker_projects(
    public_id: str,
    optional_token: Optional[str] = Depends(get_optional_bearer_token),
    db: Session = Depends(get_db),
) -> List[ProjectOwnerResponse]:
    """List portfolio projects for a worker, ordered newest first."""
    normalized_worker_id = public_id.strip().upper()
    worker = db.scalar(select(Worker).where(Worker.public_id == normalized_worker_id))
    if worker is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Worker '{public_id}' not found.",
        )
    owner_ok = is_worker_owner(worker, optional_token)

    stmt = (
        select(PortfolioProject)
        .where(PortfolioProject.worker_id == worker.id)
        .order_by(PortfolioProject.submitted_at.desc(), PortfolioProject.id.desc())
    )
    if owner_ok:
        stmt = stmt.options(
            selectinload(PortfolioProject.verification_request),
            selectinload(PortfolioProject.verification_events),
        )
    projects = db.scalars(stmt).all()
    return [
        ProjectOwnerResponse.from_project(project, is_owner=owner_ok)
        for project in projects
    ]


@router.post(
    "/projects/suggest-metadata",
    response_model=MetadataSuggestionResponse,
)
async def suggest_metadata_from_upload(
    image: UploadFile = File(...),
    worker_context: Optional[str] = Form(default=None),
    trade_hint: Optional[str] = Form(default=None),
) -> MetadataSuggestionResponse:
    """Suggest editable project metadata from an uploaded photo before saving."""
    image_bytes, detected_mime, _ext = await validate_upload_image(image)
    return await run_in_threadpool(
        suggest_project_metadata_from_bytes,
        image_bytes=image_bytes,
        mime_type=detected_mime,
        worker_context=worker_context,
        trade_hint=trade_hint,
    )


@router.post(
    "/projects/{project_id}/suggest-metadata",
    response_model=MetadataSuggestionResponse,
)
def suggest_metadata(
    project_id: str,
    raw_token: str = Depends(get_required_bearer_token),
    db: Session = Depends(get_db),
) -> MetadataSuggestionResponse:
    """Propose AI title, trade tag, skills, and description for an existing project."""
    raw_id = project_id.strip()
    project = db.scalar(
        select(PortfolioProject).where(
            or_(
                PortfolioProject.public_project_id == raw_id.upper(),
                PortfolioProject.id == raw_id,
            )
        )
    )
    if project is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Project '{project_id}' not found.",
        )
    assert_worker_owner(project.worker, raw_token)

    if not project.image_paths:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Project has no stored photo for metadata suggestion.",
        )

    try:
        image_path = resolve_stored_upload_url(project.image_paths[0])
    except (ValueError, FileNotFoundError) as exc:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Project photo file could not be located.",
        ) from exc

    return suggest_project_metadata(
        image_path=image_path,
        worker_context=project.worker_context or project.description,
        trade_hint=project.trade_tag,
    )


@router.post(
    "/projects/{project_id}/verification-link",
    response_model=VerificationLinkResponse,
)
def generate_verification_link(
    project_id: str,
    raw_token: str = Depends(get_required_bearer_token),
    db: Session = Depends(get_db),
) -> VerificationLinkResponse:
    """Generate or replace a single-use, 48-hour client verification link."""
    raw_id = project_id.strip()
    project = db.scalar(
        select(PortfolioProject).where(
            or_(
                PortfolioProject.public_project_id == raw_id.upper(),
                PortfolioProject.id == raw_id,
            )
        )
    )
    if project is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Project '{project_id}' not found.",
        )
    assert_worker_owner(project.worker, raw_token)
    return create_verification_link(db, project)
