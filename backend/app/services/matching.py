import re
from dataclasses import dataclass
from typing import Dict, List, Optional, Sequence, Set, Tuple

from sqlalchemy import select
from sqlalchemy.orm import Session, selectinload

from app.config import settings
from app.models import PortfolioProject, ProjectStatus, Worker
from app.schemas import (
    DiscoveryMatchResponse,
    MatchedProjectEvidence,
    ParsedRequirement,
    ScoreBreakdown,
    WorkerMatchItem,
)
from app.services.ai_match import normalize_trade

# Pimpri-Chinchwad & Pune urban cluster for honest locality-tier matching
# (no fabricated km distances or live GPS coordinates).
PCMC_PUNE_CLUSTER: Set[str] = {
    "akurdi",
    "nigdi",
    "pradhikaran",
    "pimpri",
    "chinchwad",
    "pcmc",
    "ravet",
    "wakad",
    "punawale",
    "thergaon",
    "bhosari",
    "chikhali",
    "hinjewadi",
    "aundh",
    "baner",
    "balewadi",
    "kothrud",
    "shivajinagar",
    "hadapsar",
    "viman nagar",
    "kharadi",
    "pune",
}

# Generic words ignored during token matching so unrelated trades never match on "repair" or "work".
_DOMAIN_STOPWORDS: Set[str] = {
    "a",
    "an",
    "and",
    "are",
    "around",
    "at",
    "badly",
    "broken",
    "check",
    "daily",
    "emergency",
    "fix",
    "fixing",
    "fitting",
    "flat",
    "for",
    "from",
    "help",
    "home",
    "house",
    "in",
    "install",
    "installation",
    "is",
    "issue",
    "jammed",
    "job",
    "local",
    "maintenance",
    "my",
    "near",
    "need",
    "needed",
    "new",
    "normal",
    "of",
    "old",
    "on",
    "or",
    "please",
    "problem",
    "quick",
    "repair",
    "repairs",
    "replace",
    "replacement",
    "required",
    "room",
    "service",
    "setup",
    "shop",
    "skilled",
    "some",
    "the",
    "this",
    "to",
    "today",
    "upgrade",
    "urgent",
    "urgently",
    "with",
    "work",
    "worker",
}


@dataclass(frozen=True)
class MatchingWeights:
    """Configurable normalized scoring weights summing to 1.0."""

    trade_skill: float = settings.MATCH_WEIGHT_TRADE_SKILL
    evidence: float = settings.MATCH_WEIGHT_EVIDENCE
    location: float = settings.MATCH_WEIGHT_LOCATION
    confirmed: float = settings.MATCH_WEIGHT_CONFIRMED
    experience: float = settings.MATCH_WEIGHT_EXPERIENCE

    def normalized(self) -> "MatchingWeights":
        total = (
            max(0.0, self.trade_skill)
            + max(0.0, self.evidence)
            + max(0.0, self.location)
            + max(0.0, self.confirmed)
            + max(0.0, self.experience)
        )
        if total <= 0:
            return MatchingWeights(0.35, 0.25, 0.20, 0.15, 0.05)
        return MatchingWeights(
            trade_skill=max(0.0, self.trade_skill) / total,
            evidence=max(0.0, self.evidence) / total,
            location=max(0.0, self.location) / total,
            confirmed=max(0.0, self.confirmed) / total,
            experience=max(0.0, self.experience) / total,
        )


def _extract_domain_tokens(text: Optional[str]) -> Set[str]:
    if not text:
        return set()
    raw_tokens = re.findall(r"[a-z0-9\u0900-\u097f]{2,}", text.lower())
    return {tok for tok in raw_tokens if tok not in _DOMAIN_STOPWORDS}


def _collect_requirement_terms(requirement: ParsedRequirement) -> Tuple[List[str], Set[str]]:
    phrases: List[str] = []
    tokens: Set[str] = set()
    for skill in requirement.required_skills or []:
        cleaned = skill.strip().lower()
        if cleaned:
            phrases.append(cleaned)
            tokens.update(_extract_domain_tokens(cleaned))
    tokens.update(_extract_domain_tokens(requirement.problem_category))
    tokens.update(_extract_domain_tokens(requirement.problem_summary))
    tokens.update(_extract_domain_tokens(requirement.original_query))
    return phrases, tokens


def _normalize_locality(location: Optional[str]) -> str:
    if not location:
        return ""
    return re.sub(r"\s+", " ", location).strip().lower()


def classify_locality_match(
    worker_location: Optional[str],
    req_location: Optional[str],
) -> Tuple[str, float, Optional[str], bool]:
    """Evaluate locality proximity honestly without inventing distances."""
    clean_req = _normalize_locality(req_location)
    clean_worker = (worker_location or "").strip()
    clean_worker_norm = _normalize_locality(clean_worker)

    if not clean_req:
        return ("unspecified", 50.0, None, False)

    if not clean_worker_norm:
        return ("different_region", 0.0, None, True)

    if clean_worker_norm == clean_req or clean_req in clean_worker_norm or clean_worker_norm in clean_req:
        return ("exact", 100.0, f"Located in {clean_worker}.", True)

    if clean_worker_norm in PCMC_PUNE_CLUSTER and clean_req in PCMC_PUNE_CLUSTER:
        return (
            "nearby_cluster",
            65.0,
            f"Located in nearby {clean_worker} (same Pimpri-Chinchwad / Pune area; exact distance not calculated).",
            True,
        )

    return ("different_region", 0.0, None, True)


def score_location_proximity(
    worker_location: Optional[str],
    req_location: Optional[str],
) -> Tuple[float, Optional[str], bool]:
    """Return (0..100 score, honest locality explanation, whether location was considered)."""
    _, score, reason, considered = classify_locality_match(worker_location, req_location)
    return (round(score, 2), reason, considered)


def _match_worker_skills(
    worker_skills: Sequence[str],
    req_phrases: Sequence[str],
    req_tokens: Set[str],
) -> List[str]:
    matched: List[str] = []
    for raw_skill in worker_skills or []:
        skill = str(raw_skill or "").strip()
        if not skill:
            continue
        skill_lower = skill.lower()
        skill_tokens = _extract_domain_tokens(skill_lower)
        phrase_hit = any(
            phrase in skill_lower or skill_lower in phrase for phrase in req_phrases
        )
        token_hit = bool(skill_tokens & req_tokens)
        if phrase_hit or token_hit:
            matched.append(skill)
    return matched


def _public_projects(projects: Sequence[PortfolioProject]) -> List[PortfolioProject]:
    """Filter out declined/non-public projects before scoring or returning evidence."""
    return [
        proj
        for proj in (projects or [])
        if getattr(proj, "status", None)
        in (ProjectStatus.CLIENT_CONFIRMED.value, ProjectStatus.SUBMITTED.value)
    ]


def check_worker_eligibility(
    worker: Worker,
    projects: Sequence[PortfolioProject],
    requirement: ParsedRequirement,
    *,
    req_trade: Optional[str] = None,
    req_terms: Optional[Tuple[List[str], Set[str]]] = None,
) -> Tuple[bool, str]:
    """Determine if a worker has a usable public profile and genuine relevance."""
    if (
        not (worker.name or "").strip()
        or not (worker.primary_trade or "").strip()
        or not (worker.location or "").strip()
    ):
        return (False, "incomplete_profile")

    tier, _, _, _ = classify_locality_match(worker.location, requirement.location)
    if tier == "different_region":
        return (False, "outside_requested_location")

    resolved_trade = req_trade if req_trade is not None else normalize_trade(requirement.trade)
    worker_trade = normalize_trade(worker.primary_trade)
    req_phrases, req_tokens = (
        req_terms if req_terms is not None else _collect_requirement_terms(requirement)
    )

    matched_skills = _match_worker_skills(worker.skills or [], req_phrases, req_tokens)
    public_projs = _public_projects(projects)

    # Check if any public project demonstrates requested trade or skills
    project_trade_hit = bool(
        resolved_trade and any(normalize_trade(p.trade_tag) == resolved_trade for p in public_projs)
    )
    project_domain_hit = False
    for proj in public_projs:
        proj_tokens = (
            _extract_domain_tokens(proj.title)
            | _extract_domain_tokens(proj.description)
            | _extract_domain_tokens(" ".join(proj.skills or []))
        )
        if proj_tokens & req_tokens:
            project_domain_hit = True
            break

    if resolved_trade:
        if worker_trade == resolved_trade:
            return (True, "trade_match")
        if matched_skills and project_trade_hit:
            return (True, "cross_trade_evidence_match")
        return (False, "trade_mismatch")

    # Requirement had no explicit trade: rely on meaningful skill/bio/project token overlap
    if not req_phrases and not req_tokens:
        return (False, "insufficient_query_details")

    bio_tokens = _extract_domain_tokens(worker.bio)
    trade_tokens = _extract_domain_tokens(worker_trade)
    if matched_skills or project_domain_hit or (bio_tokens & req_tokens) or (trade_tokens & req_tokens):
        return (True, "symptom_match")

    return (False, "no_relevant_skills_or_evidence")


def score_trade_and_skills(
    worker: Worker,
    requirement: ParsedRequirement,
    *,
    req_trade: Optional[str] = None,
    req_terms: Optional[Tuple[List[str], Set[str]]] = None,
) -> Tuple[float, List[str], Optional[str]]:
    """Score primary trade alignment and skill relevance (0..100)."""
    resolved_trade = req_trade if req_trade is not None else normalize_trade(requirement.trade)
    worker_trade = normalize_trade(worker.primary_trade)
    req_phrases, req_tokens = (
        req_terms if req_terms is not None else _collect_requirement_terms(requirement)
    )
    matched_skills = _match_worker_skills(worker.skills or [], req_phrases, req_tokens)

    trade_matches = bool(resolved_trade and worker_trade == resolved_trade)
    base_trade = 65.0 if trade_matches else 0.0

    skill_points = 0.0
    if matched_skills:
        if len(matched_skills) == 1:
            skill_points = 20.0
        elif len(matched_skills) == 2:
            skill_points = 30.0
        else:
            skill_points = 35.0
    elif trade_matches and not requirement.required_skills:
        # When customer stated only a trade or general problem without specific skill chips,
        # do not unfairly penalize eligible workers for missing required_skills targets.
        skill_points = 15.0

    # If requirement didn't specify trade but worker skills/bio matched problem tokens
    if not resolved_trade and matched_skills:
        base_trade = 55.0
        total = min(100.0, base_trade + skill_points)
    elif not resolved_trade and _extract_domain_tokens(worker.bio) & req_tokens:
        total = 55.0
    else:
        total = min(100.0, base_trade + skill_points)

    reasons_parts: List[str] = []
    if trade_matches and resolved_trade:
        reasons_parts.append(f"Primary trade matches {resolved_trade}")
    if matched_skills:
        reasons_parts.append(f"lists relevant skills ({', '.join(matched_skills)})")
    elif not resolved_trade and reasons_parts == []:
        reasons_parts.append(f"Profile work summary aligns with the requested {worker.primary_trade} problem")

    reason = f"{reasons_parts[0]}; {reasons_parts[1]}." if len(reasons_parts) == 2 else (
        f"{reasons_parts[0]}." if reasons_parts else None
    )
    return (round(total, 2), matched_skills, reason)


def score_project_evidence(
    projects: Sequence[PortfolioProject],
    requirement: ParsedRequirement,
    *,
    req_trade: Optional[str] = None,
    req_terms: Optional[Tuple[List[str], Set[str]]] = None,
) -> Tuple[float, List[MatchedProjectEvidence], List[str]]:
    """Score portfolio work relevance using public project titles, skills, and descriptions."""
    public_projs = _public_projects(projects)
    if not public_projs:
        return (0.0, [], [])

    resolved_trade = req_trade if req_trade is not None else normalize_trade(requirement.trade)
    req_phrases, req_tokens = (
        req_terms if req_terms is not None else _collect_requirement_terms(requirement)
    )

    relevant: List[Tuple[int, PortfolioProject, List[str]]] = []
    confirmed_relevant_count = 0
    submitted_relevant_count = 0
    trade_aligned_count = 0

    for proj in public_projs:
        proj_trade = normalize_trade(proj.trade_tag)
        is_trade_aligned = bool(resolved_trade and proj_trade == resolved_trade)
        if is_trade_aligned:
            trade_aligned_count += 1

        proj_skill_list = [str(s).strip() for s in (proj.skills or []) if str(s).strip()]
        proj_text = f"{proj.title} {proj.description} {' '.join(proj_skill_list)}".lower()
        proj_tokens = (
            _extract_domain_tokens(proj.title)
            | _extract_domain_tokens(proj.description)
            | _extract_domain_tokens(" ".join(proj_skill_list))
        )

        matched_terms: List[str] = []
        for phrase in req_phrases:
            if phrase in proj_text and phrase not in matched_terms:
                matched_terms.append(phrase)
        for tok in sorted(proj_tokens & req_tokens):
            if tok not in matched_terms:
                matched_terms.append(tok)

        if matched_terms or is_trade_aligned:
            is_confirmed = proj.status == ProjectStatus.CLIENT_CONFIRMED.value
            relevance_rank = (2 if matched_terms else 1) + (2 if is_confirmed else 0)
            relevant.append((relevance_rank, proj, matched_terms[:5]))
            if matched_terms:
                if is_confirmed:
                    confirmed_relevant_count += 1
                else:
                    submitted_relevant_count += 1

    relevant.sort(
        key=lambda item: (-item[0], item[1].public_project_id),
    )

    if confirmed_relevant_count >= 2:
        score = 100.0
    elif confirmed_relevant_count == 1 and submitted_relevant_count >= 1:
        score = 92.0
    elif confirmed_relevant_count == 1:
        score = 85.0
    elif submitted_relevant_count >= 2:
        score = 70.0
    elif submitted_relevant_count == 1:
        score = 55.0
    elif trade_aligned_count >= 2:
        score = 45.0
    elif trade_aligned_count == 1:
        score = 35.0
    else:
        score = 0.0

    evidence_items: List[MatchedProjectEvidence] = []
    for _, proj, matched_terms in relevant[:3]:
        first_image = proj.image_paths[0] if getattr(proj, "image_paths", None) else None
        status_lit = (
            "CLIENT_CONFIRMED"
            if proj.status == ProjectStatus.CLIENT_CONFIRMED.value
            else "SUBMITTED"
        )
        evidence_items.append(
            MatchedProjectEvidence(
                public_project_id=proj.public_project_id,
                title=proj.title,
                trade_tag=proj.trade_tag,
                status=status_lit,
                image_path=first_image,
                matched_terms=matched_terms,
            )
        )

    reasons: List[str] = []
    confirmed_items = [item for item in evidence_items if item.status == "CLIENT_CONFIRMED"]
    submitted_items = [item for item in evidence_items if item.status == "SUBMITTED"]
    if confirmed_items:
        titles = ", ".join(f'"{item.title}"' for item in confirmed_items[:2])
        label = "project" if len(confirmed_items) == 1 else "projects"
        reasons.append(f"Client-confirmed work evidence includes {titles} ({label}).")
    if submitted_items:
        titles = ", ".join(f'"{item.title}"' for item in submitted_items[:2])
        reasons.append(
            f"Worker-submitted portfolio includes {titles} (not yet client-confirmed)."
        )

    return (round(score, 2), evidence_items, reasons)


def score_confirmed_history(
    projects: Sequence[PortfolioProject],
    requirement: ParsedRequirement,
) -> Tuple[float, Optional[str]]:
    """Score client-confirmed work history with a saturating cap so new workers stay competitive."""
    public_projs = _public_projects(projects)
    confirmed_projs = [
        proj
        for proj in public_projs
        if proj.status == ProjectStatus.CLIENT_CONFIRMED.value
    ]
    submitted_only_count = sum(
        1 for proj in public_projs if proj.status == ProjectStatus.SUBMITTED.value
    )
    confirmed_count = len(confirmed_projs)
    if confirmed_count == 0:
        if submitted_only_count > 0:
            return (
                0.0,
                f"New/unconfirmed portfolio: 0 client-confirmed projects ({submitted_only_count} worker-submitted).",
            )
        return (0.0, "New profile with 0 client-confirmed projects yet (eligible based on trade/skills).")

    req_trade = normalize_trade(requirement.trade)
    relevant_confirmed = sum(
        1 for proj in confirmed_projs if req_trade and normalize_trade(proj.trade_tag) == req_trade
    )

    if confirmed_count == 1:
        base = 65.0 + (10.0 if relevant_confirmed >= 1 else 0.0)
    elif confirmed_count == 2:
        base = 85.0 + (5.0 if relevant_confirmed >= 1 else 0.0)
    else:
        base = 100.0

    noun = "project" if confirmed_count == 1 else "projects"
    return (round(base, 2), f"{confirmed_count} client-confirmed {noun} recorded on profile.")


def score_experience(experience_years: Optional[int]) -> Tuple[float, Optional[str]]:
    """Score stated years of experience gently; missing experience never fakes positive points."""
    if experience_years is None:
        return (0.0, None)
    capped = min(100.0, max(0.0, float(experience_years) * 12.5))
    unit = "year" if experience_years == 1 else "years"
    return (round(capped, 2), f"{experience_years} {unit} of stated experience.")


def _build_budget_note(
    daily_rate_inr: Optional[int],
    budget_inr: Optional[int],
) -> Optional[str]:
    if budget_inr is None:
        return None
    if daily_rate_inr is None:
        return "Daily rate not listed on profile."
    if daily_rate_inr <= budget_inr:
        return f"Indicative daily rate ₹{daily_rate_inr}/day is within your ₹{budget_inr} budget note."
    return f"Indicative daily rate ₹{daily_rate_inr}/day is above your ₹{budget_inr} budget note."


def match_workers(
    db: Session,
    requirement: ParsedRequirement,
    weights: Optional[MatchingWeights] = None,
) -> DiscoveryMatchResponse:
    """Filter, deterministically rank, and explain eligible workers from stored DB facts."""
    w = (weights or MatchingWeights()).normalized()
    location_considered = bool(_normalize_locality(requirement.location))
    precomputed_trade = normalize_trade(requirement.trade)
    precomputed_terms = _collect_requirement_terms(requirement)

    workers = list(
        db.scalars(
            select(Worker)
            .options(selectinload(Worker.projects))
            .order_by(Worker.public_id.asc())
        ).all()
    )

    matches: List[WorkerMatchItem] = []

    for worker in workers:
        public_projs = _public_projects(worker.projects or [])
        eligible, _ = check_worker_eligibility(
            worker,
            public_projs,
            requirement,
            req_trade=precomputed_trade,
            req_terms=precomputed_terms,
        )
        if not eligible:
            continue

        s_trade, matched_skills, trade_reason = score_trade_and_skills(
            worker,
            requirement,
            req_trade=precomputed_trade,
            req_terms=precomputed_terms,
        )
        s_evidence, relevant_projects, evidence_reasons = score_project_evidence(
            public_projs,
            requirement,
            req_trade=precomputed_trade,
            req_terms=precomputed_terms,
        )
        s_location, location_reason, loc_considered = score_location_proximity(
            worker.location, requirement.location
        )
        location_considered = loc_considered
        s_confirmed, confirmed_reason = score_confirmed_history(public_projs, requirement)
        s_experience, experience_reason = score_experience(worker.experience_years)

        raw_score = (
            w.trade_skill * s_trade
            + w.evidence * s_evidence
            + w.location * s_location
            + w.confirmed * s_confirmed
            + w.experience * s_experience
        )
        total_score = int(max(0, min(100, round(raw_score))))

        confirmed_count = sum(
            1 for p in public_projs if p.status == ProjectStatus.CLIENT_CONFIRMED.value
        )
        submitted_count = sum(
            1 for p in public_projs if p.status == ProjectStatus.SUBMITTED.value
        )

        reasons: List[str] = []
        if trade_reason:
            reasons.append(trade_reason)
        if location_reason:
            reasons.append(location_reason)
        elif not location_considered:
            reasons.append(
                f"Based in {worker.location} (no location filter entered, so proximity was not used to rank)."
            )
        reasons.extend(evidence_reasons)
        if confirmed_reason:
            reasons.append(confirmed_reason)
        if experience_reason:
            reasons.append(experience_reason)
        budget_note = _build_budget_note(worker.daily_rate_inr, requirement.budget_inr)
        if budget_note:
            reasons.append(budget_note)

        show_phone = bool(worker.show_phone_publicly)
        public_phone = worker.phone if (show_phone and worker.phone) else None

        matches.append(
            WorkerMatchItem(
                worker_public_id=worker.public_id,
                name=worker.name,
                primary_trade=worker.primary_trade,
                location=worker.location,
                skills=list(worker.skills or []),
                matched_skills=matched_skills,
                experience_years=worker.experience_years,
                daily_rate_inr=worker.daily_rate_inr,
                confirmed_project_count=confirmed_count,
                submitted_project_count=submitted_count,
                phone=public_phone,
                show_phone_publicly=show_phone,
                is_demo=bool(worker.is_demo),
                score=total_score,
                score_breakdown=ScoreBreakdown(
                    trade_skill_score=s_trade,
                    evidence_score=s_evidence,
                    location_score=s_location,
                    confirmed_history_score=s_confirmed,
                    experience_score=s_experience,
                ),
                reasons=reasons,
                evidence_project_ids=[item.public_project_id for item in relevant_projects],
                relevant_projects=relevant_projects,
            )
        )

    matches.sort(
        key=lambda item: (-item.score, -item.confirmed_project_count, item.worker_public_id)
    )

    no_match = len(matches) == 0
    empty_reason: Optional[str] = None
    if no_match:
        trade_label = requirement.trade or "requested work"
        if requirement.location:
            empty_reason = (
                f"No registered workers currently match {trade_label} around {requirement.location}. "
                "Try broadening the locality, clearing the trade filter, or describing another symptom."
            )
        else:
            empty_reason = (
                f"No registered workers currently match {trade_label}. "
                "Try editing the trade/skills above or describing the work in more detail."
            )

    demo_data_included = any(item.is_demo for item in matches)

    return DiscoveryMatchResponse(
        parsed_requirement=requirement,
        matches=matches,
        no_match=no_match,
        location_considered=location_considered,
        demo_data_included=demo_data_included,
        empty_reason=empty_reason,
    )
