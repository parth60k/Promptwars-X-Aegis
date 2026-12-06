from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session, selectinload

from app.database import get_db
from app.models import Worker
from app.schemas import (
    VerificationContextResponse,
    VerificationDecisionRequest,
    VerificationDecisionResponse,
    WorkerPublicResponse,
)
from app.services.verification import (
    consume_verification_token,
    get_verification_context,
)

router = APIRouter(tags=["public"])


@router.get("/workers/{public_id}/public", response_model=WorkerPublicResponse)
def get_public_worker(
    public_id: str,
    db: Session = Depends(get_db),
) -> WorkerPublicResponse:
    """Return strictly allowlisted public worker profile and projects without auth."""
    normalized_id = public_id.strip().upper()
    worker = db.scalar(
        select(Worker)
        .options(selectinload(Worker.projects))
        .where(Worker.public_id == normalized_id)
    )
    if worker is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Worker '{public_id}' not found.",
        )
    return WorkerPublicResponse.from_worker(worker)


@router.get("/verify/{token}", response_model=VerificationContextResponse)
def get_verification_page_context(
    token: str,
    db: Session = Depends(get_db),
) -> VerificationContextResponse:
    """Fetch minimal project context for client confirmation (no login required)."""
    return get_verification_context(db, token)


@router.post("/verify/{token}/confirm", response_model=VerificationDecisionResponse)
def submit_verification_decision(
    token: str,
    payload: VerificationDecisionRequest,
    db: Session = Depends(get_db),
) -> VerificationDecisionResponse:
    """Confirm or decline project completion and consume the single-use token."""
    return consume_verification_token(db, token, payload)
