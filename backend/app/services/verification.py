import hmac
from datetime import timedelta
from typing import Optional

from fastapi import HTTPException, status
from sqlalchemy import delete, select, update
from sqlalchemy.orm import Session, joinedload

from app.config import settings
from app.models import (
    PortfolioProject,
    ProjectStatus,
    VerificationEvent,
    VerificationEventType,
    VerificationRequest,
    as_utc,
    utc_now,
)
from app.schemas import (
    VerificationContextResponse,
    VerificationDecisionRequest,
    VerificationDecisionResponse,
    VerificationLinkResponse,
)
from app.services.auth import generate_capability_token, hash_token


def create_verification_link(db: Session, project: PortfolioProject) -> VerificationLinkResponse:
    """Generate a single-use expiring verification token, replacing any previous link."""
    if project.status != ProjectStatus.SUBMITTED.value:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Only worker-submitted projects awaiting confirmation can generate a verification link.",
        )

    raw_token, token_hash = generate_capability_token()
    now = utc_now()
    expires_at = now + timedelta(hours=settings.VERIFICATION_TOKEN_TTL_HOURS)

    try:
        db.execute(
            delete(VerificationRequest).where(
                VerificationRequest.project_id == project.id
            )
        )
        db.flush()

        ver_req = VerificationRequest(
            project_id=project.id,
            token_hash=token_hash,
            expires_at=expires_at,
            used_at=None,
            created_at=now,
        )
        db.add(ver_req)
        db.commit()
    except Exception:
        db.rollback()
        raise

    verification_url = f"{settings.FRONTEND_ORIGIN.rstrip('/')}/verify/{raw_token}"
    return VerificationLinkResponse(
        verification_url=verification_url,
        expires_at=expires_at,
    )


def get_verification_context(db: Session, raw_token: str) -> VerificationContextResponse:
    """Fetch minimal project-specific context for a verification token."""
    cleaned = raw_token.strip()
    if not cleaned:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="This verification link is invalid or has been replaced.",
        )

    token_hash = hash_token(cleaned)
    ver_req = db.scalar(
        select(VerificationRequest)
        .options(
            joinedload(VerificationRequest.project).joinedload(PortfolioProject.worker)
        )
        .where(VerificationRequest.token_hash == token_hash)
    )
    if ver_req is None or not hmac.compare_digest(ver_req.token_hash, token_hash):
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="This verification link is invalid or has been replaced.",
        )

    project = ver_req.project
    worker = project.worker if project is not None else None
    if project is None or worker is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="The project for this verification link could not be found.",
        )

    now = utc_now()
    expires_utc = as_utc(ver_req.expires_at)
    is_expired = expires_utc <= now
    is_already_confirmed = project.status == ProjectStatus.CLIENT_CONFIRMED.value
    is_used = (ver_req.used_at is not None) or is_already_confirmed

    if is_already_confirmed:
        state_reason = "already_confirmed"
        can_confirm = False
    elif ver_req.used_at is not None:
        state_reason = "already_used"
        can_confirm = False
    elif is_expired:
        state_reason = "expired"
        can_confirm = False
    elif project.status == ProjectStatus.SUBMITTED.value:
        state_reason = "ready"
        can_confirm = True
    else:
        state_reason = "already_used"
        can_confirm = False

    return VerificationContextResponse(
        project_id=project.public_project_id,
        public_project_id=project.public_project_id,
        worker_name=worker.name,
        worker_public_id=worker.public_id,
        title=project.title,
        trade_tag=project.trade_tag,
        description=project.description,
        worker_context=project.worker_context,
        image_paths=list(project.image_paths or []),
        status=project.status,  # type: ignore[arg-type]
        expires_at=expires_utc,
        confirmed_at=as_utc(project.confirmed_at) if project.confirmed_at else None,
        is_expired=is_expired,
        is_used=is_used,
        can_confirm=can_confirm,
        state_reason=state_reason,  # type: ignore[arg-type]
        is_demo=bool(project.is_demo),
    )


def consume_verification_token(
    db: Session,
    raw_token: str,
    decision: VerificationDecisionRequest,
) -> VerificationDecisionResponse:
    """Atomically consume a verification token and record confirmation or decline."""
    cleaned = raw_token.strip()
    if not cleaned:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Invalid or replaced verification link.",
        )

    token_hash = hash_token(cleaned)
    ver_req = db.scalar(
        select(VerificationRequest)
        .options(
            joinedload(VerificationRequest.project).joinedload(PortfolioProject.worker)
        )
        .where(VerificationRequest.token_hash == token_hash)
    )
    if ver_req is None or not hmac.compare_digest(ver_req.token_hash, token_hash):
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="This verification link is invalid or has been replaced.",
        )

    project = db.scalar(
        select(PortfolioProject).where(PortfolioProject.id == ver_req.project_id)
    )
    if project is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Associated project could not be found.",
        )

    if project.status == ProjectStatus.CLIENT_CONFIRMED.value:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="This project has already been confirmed.",
        )
    if project.status != ProjectStatus.SUBMITTED.value:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="This project is not eligible for confirmation.",
        )
    if ver_req.used_at is not None:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="This verification link has already been used.",
        )

    now = utc_now()
    if as_utc(ver_req.expires_at) <= now:
        raise HTTPException(
            status_code=status.HTTP_410_GONE,
            detail="This verification link has expired.",
        )

    clean_client_name: Optional[str] = None
    if decision.client_name and decision.client_name.strip():
        clean_client_name = decision.client_name.strip()[:120]

    try:
        # Atomically claim the unused, unexpired verification token
        consume_res = db.execute(
            update(VerificationRequest)
            .where(
                VerificationRequest.id == ver_req.id,
                VerificationRequest.token_hash == token_hash,
                VerificationRequest.used_at.is_(None),
                VerificationRequest.expires_at > now,
            )
            .values(used_at=now)
            .execution_options(synchronize_session=False)
        )
        if consume_res.rowcount != 1:
            db.rollback()
            fresh_req = db.scalar(
                select(VerificationRequest).where(VerificationRequest.id == ver_req.id)
            )
            if (
                fresh_req is not None
                and fresh_req.used_at is None
                and as_utc(fresh_req.expires_at) <= utc_now()
            ):
                raise HTTPException(
                    status_code=status.HTTP_410_GONE,
                    detail="This verification link has expired.",
                )
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="This verification link has already been used.",
            )

        if decision.decision == "confirm":
            proj_res = db.execute(
                update(PortfolioProject)
                .where(
                    PortfolioProject.id == project.id,
                    PortfolioProject.status == ProjectStatus.SUBMITTED.value,
                )
                .values(
                    status=ProjectStatus.CLIENT_CONFIRMED.value,
                    confirmed_at=now,
                    client_name=clean_client_name,
                )
                .execution_options(synchronize_session=False)
            )
            if proj_res.rowcount != 1:
                db.rollback()
                raise HTTPException(
                    status_code=status.HTTP_409_CONFLICT,
                    detail="This project has already been confirmed.",
                )

            event = VerificationEvent(
                project_id=project.id,
                event_type=VerificationEventType.CLIENT_CONFIRMED.value,
                client_name=clean_client_name,
                created_at=now,
                source="public_verification_link",
            )
            db.add(event)
            db.commit()
            return VerificationDecisionResponse(
                project_id=project.public_project_id,
                status="CLIENT_CONFIRMED",
                decision_recorded="CLIENT_CONFIRMED",
                confirmed_at=now,
            )

        # Client declined: record CLIENT_DECLINED event while leaving project status SUBMITTED
        event = VerificationEvent(
            project_id=project.id,
            event_type=VerificationEventType.CLIENT_DECLINED.value,
            client_name=clean_client_name,
            created_at=now,
            source="public_verification_link",
        )
        db.add(event)
        db.commit()
        return VerificationDecisionResponse(
            project_id=project.public_project_id,
            status="SUBMITTED",
            decision_recorded="CLIENT_DECLINED",
            confirmed_at=None,
        )
    except HTTPException:
        raise
    except Exception:
        db.rollback()
        raise
