import re
from typing import List, Optional

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.database import get_db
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

_CONTROL_RE = re.compile(r"[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]+")


def _clean_optional_text(value: Optional[str], max_len: int) -> Optional[str]:
    if value is None:
        return None
    cleaned = _CONTROL_RE.sub(" ", value)
    cleaned = re.sub(r"\s+", " ", cleaned).strip()
    if not cleaned:
        return None
    return cleaned[:max_len]


def _clean_skill_list(raw_skills: List[str]) -> List[str]:
    result: List[str] = []
    seen = set()
    for raw in raw_skills or []:
        cleaned = _clean_optional_text(str(raw), 64)
        if not cleaned:
            continue
        lowered = cleaned.lower()
        if lowered not in seen:
            seen.add(lowered)
            result.append(lowered)
        if len(result) >= 8:
            break
    return result


@router.post("/parse", response_model=ParsedRequirement)
def parse_query(payload: DiscoveryQueryRequest) -> ParsedRequirement:
    """Parse a natural-language customer request into editable structured requirements."""
    try:
        return parse_customer_query(payload.query)
    except ValueError as exc:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail=str(exc),
        ) from exc


@router.post("/match", response_model=DiscoveryMatchResponse)
def match_query(
    payload: DiscoveryMatchRequest,
    db: Session = Depends(get_db),
) -> DiscoveryMatchResponse:
    """Filter, deterministically rank, and explain eligible workers from customer-approved criteria."""
    trade = normalize_trade(_clean_optional_text(payload.trade, 80))
    required_skills = _clean_skill_list(payload.required_skills)
    problem_category = _clean_optional_text(payload.problem_category, 120)
    problem_summary = _clean_optional_text(payload.problem_summary, 500)
    location = _clean_optional_text(payload.location, 120)
    original_query = _clean_optional_text(payload.original_query, 1000)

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
                status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                detail=str(exc),
            ) from exc
        requirement = parse_customer_query(clean_query)
    else:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="Please describe your problem or provide search criteria.",
        )

    return match_workers(db, requirement)
