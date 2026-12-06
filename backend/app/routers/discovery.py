from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.database import get_db
from app.routers._utils import clean_optional_text, dedupe_clean_skills
from app.schemas import (
    DiscoveryMatchRequest,
    DiscoveryMatchResponse,
    DiscoveryQueryRequest,
    ParsedRequirement,
)
from app.services.ai_match import (
    normalize_trade,
    parse_customer_query,
    sanitize_customer_query,
)
from app.services.matching import match_workers

router = APIRouter(prefix="/discovery", tags=["discovery"])


@router.post("/parse", response_model=ParsedRequirement)
def parse_query(payload: DiscoveryQueryRequest) -> ParsedRequirement:
    """Parse a natural-language customer request into editable structured requirements."""
    try:
        return parse_customer_query(payload.query)
    except ValueError as exc:
        raise HTTPException(
            status_code=422,
            detail=str(exc),
        ) from exc


@router.post("/match", response_model=DiscoveryMatchResponse)
def match_query(
    payload: DiscoveryMatchRequest,
    db: Session = Depends(get_db),
) -> DiscoveryMatchResponse:
    """Filter, deterministically rank, and explain eligible workers from customer-approved criteria."""
    trade = normalize_trade(
        clean_optional_text(payload.trade, max_len=80, strip_control_chars=True)
    )
    required_skills = dedupe_clean_skills(
        payload.required_skills, lowercase=True, max_items=8, max_len=64
    )
    problem_category = clean_optional_text(
        payload.problem_category, max_len=120, strip_control_chars=True
    )
    problem_summary = clean_optional_text(
        payload.problem_summary, max_len=500, strip_control_chars=True
    )
    location = clean_optional_text(
        payload.location, max_len=120, strip_control_chars=True
    )
    original_query = clean_optional_text(
        payload.original_query, max_len=1000, strip_control_chars=True
    )

    has_structured_input = any(
        [
            trade,
            required_skills,
            problem_category,
            problem_summary,
            location,
        ]
    )

    if has_structured_input:
        budget_min = payload.budget_min_inr
        budget_max = payload.budget_inr
        if budget_min is not None and budget_max is not None and budget_min > budget_max:
            budget_min, budget_max = budget_max, budget_min

        missing_fields: List[str] = []
        if not trade:
            missing_fields.append("trade")
        if not location:
            missing_fields.append("location")
        if not problem_summary and not required_skills and not problem_category:
            missing_fields.append("problem_details")

        requirement = ParsedRequirement(
            original_query=original_query or problem_summary or "",
            trade=trade,
            required_skills=required_skills,
            problem_category=problem_category,
            problem_summary=problem_summary or original_query,
            location=location,
            urgency=payload.urgency,
            budget_min_inr=budget_min,
            budget_inr=budget_max,
            missing_fields=missing_fields,
            fallback_used=False,
            notice=None,
        )
    elif payload.query is not None:
        try:
            clean_query = sanitize_customer_query(payload.query)
        except ValueError as exc:
            raise HTTPException(
                status_code=422,
                detail=str(exc),
            ) from exc
        requirement = parse_customer_query(clean_query)
    else:
        raise HTTPException(
            status_code=422,
            detail="Please describe your problem or provide search criteria.",
        )

    return match_workers(db, requirement)
