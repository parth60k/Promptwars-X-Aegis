from datetime import datetime
from typing import List, Literal, Optional

from pydantic import BaseModel, ConfigDict, Field


class HealthResponse(BaseModel):
    """Health check response payload."""

    status: str
    service: str
    database: str
    seeded_demo_workers: int
    demo_notice: str


class WorkerProfileDraft(BaseModel):
    """Structured worker draft extracted from voice or transcript."""

    name: Optional[str] = None
    primary_trade: Optional[str] = None
    skills: List[str] = Field(default_factory=list)
    experience_years: Optional[int] = Field(default=None, ge=0, le=70)
    location: Optional[str] = None
    daily_rate_inr: Optional[int] = Field(default=None, ge=0)
    bio: Optional[str] = None
    preferred_language: Literal["en", "hi", "mr"] = "en"
    spoken_languages: List[str] = Field(default_factory=list)


class VoiceExtractRequest(BaseModel):
    """Transcript-based voice extraction request."""

    transcript: str = Field(..., min_length=1, max_length=5000)
    preferred_language: Literal["en", "hi", "mr"] = "en"


class VoiceExtractResponse(BaseModel):
    """Voice extraction response with missing field indicators."""

    draft: WorkerProfileDraft
    missing_fields: List[str] = Field(default_factory=list)
    needs_review: bool = True
    fallback_used: bool = False
    transcript: Optional[str] = None
    notice: Optional[str] = None


class WorkerCreateRequest(BaseModel):
    """Request to create a worker profile after explicit worker review."""

    name: str = Field(..., min_length=1, max_length=120)
    phone: Optional[str] = Field(default=None, max_length=32)
    show_phone_publicly: bool = False
    primary_trade: str = Field(..., min_length=1, max_length=80)
    skills: List[str] = Field(default_factory=list)
    experience_years: Optional[int] = Field(default=None, ge=0, le=70)
    location: str = Field(..., min_length=1, max_length=120)
    daily_rate_inr: Optional[int] = Field(default=None, ge=0)
    bio: Optional[str] = Field(default=None, max_length=1500)
    preferred_language: Literal["en", "hi", "mr"] = "en"


class WorkerUpdateRequest(BaseModel):
    """Partial update request for a worker profile."""

    name: Optional[str] = Field(default=None, min_length=1, max_length=120)
    phone: Optional[str] = Field(default=None, max_length=32)
    show_phone_publicly: Optional[bool] = None
    primary_trade: Optional[str] = Field(default=None, min_length=1, max_length=80)
    skills: Optional[List[str]] = None
    experience_years: Optional[int] = Field(default=None, ge=0, le=70)
    location: Optional[str] = Field(default=None, min_length=1, max_length=120)
    daily_rate_inr: Optional[int] = Field(default=None, ge=0)
    bio: Optional[str] = Field(default=None, max_length=1500)
    preferred_language: Optional[Literal["en", "hi", "mr"]] = None


class ProjectPublicResponse(BaseModel):
    """Public-safe portfolio project representation (no client_name or tokens)."""

    model_config = ConfigDict(from_attributes=True)

    public_project_id: str
    title: str
    trade_tag: str
    skills: List[str]
    description: str
    image_paths: List[str]
    before_image_path: Optional[str] = None
    after_image_path: Optional[str] = None
    status: Literal["SUBMITTED", "CLIENT_CONFIRMED", "DECLINED"]
    ai_assisted: bool
    is_demo: bool
    submitted_at: datetime
    confirmed_at: Optional[datetime] = None


class OwnerVerificationSummary(BaseModel):
    """Owner-only verification request status summary (never exposes raw token or hash)."""

    state: Literal["none", "active", "expired", "declined", "confirmed"]
    expires_at: Optional[datetime] = None
    last_event_at: Optional[datetime] = None


class ProjectOwnerResponse(ProjectPublicResponse):
    """Worker profile project representation; owner-only fields stripped when unauthenticated."""

    id: Optional[str] = None
    worker_context: Optional[str] = None
    client_name: Optional[str] = None
    verification_summary: Optional[OwnerVerificationSummary] = None

    @classmethod
    def from_project(cls, project: object, is_owner: bool = False) -> "ProjectOwnerResponse":
        """Serialize a project, exposing private/owner fields only when authorized."""
        from app.models import as_utc, utc_now

        status_val = getattr(project, "status", "SUBMITTED")
        summary: Optional[OwnerVerificationSummary] = None
        if is_owner:
            ver_req = getattr(project, "verification_request", None)
            events = list(getattr(project, "verification_events", []) or [])
            sorted_events = sorted(
                events,
                key=lambda ev: getattr(ev, "created_at"),
                reverse=True,
            )
            last_event = sorted_events[0] if sorted_events else None
            last_event_at = getattr(last_event, "created_at", None) if last_event else None

            if status_val == "CLIENT_CONFIRMED":
                summary = OwnerVerificationSummary(
                    state="confirmed",
                    expires_at=None,
                    last_event_at=getattr(project, "confirmed_at", None) or last_event_at,
                )
            elif ver_req is not None and getattr(ver_req, "used_at", None) is None:
                expires_at = as_utc(getattr(ver_req, "expires_at"))
                if expires_at > utc_now():
                    summary = OwnerVerificationSummary(
                        state="active",
                        expires_at=expires_at,
                        last_event_at=last_event_at,
                    )
                else:
                    summary = OwnerVerificationSummary(
                        state="expired",
                        expires_at=expires_at,
                        last_event_at=last_event_at,
                    )
            elif last_event is not None and getattr(last_event, "event_type", None) == "CLIENT_DECLINED":
                summary = OwnerVerificationSummary(
                    state="declined",
                    expires_at=None,
                    last_event_at=last_event_at,
                )
            else:
                summary = OwnerVerificationSummary(
                    state="none",
                    expires_at=None,
                    last_event_at=last_event_at,
                )

        return cls(
            public_project_id=getattr(project, "public_project_id"),
            title=getattr(project, "title"),
            trade_tag=getattr(project, "trade_tag"),
            skills=list(getattr(project, "skills", []) or []),
            description=getattr(project, "description"),
            image_paths=list(getattr(project, "image_paths", []) or []),
            before_image_path=getattr(project, "before_image_path", None),
            after_image_path=getattr(project, "after_image_path", None),
            status=status_val,
            ai_assisted=bool(getattr(project, "ai_assisted", False)),
            is_demo=bool(getattr(project, "is_demo", False)),
            submitted_at=getattr(project, "submitted_at"),
            confirmed_at=getattr(project, "confirmed_at", None),
            id=getattr(project, "id") if is_owner else None,
            worker_context=getattr(project, "worker_context", None) if is_owner else None,
            client_name=getattr(project, "client_name", None) if is_owner else None,
            verification_summary=summary if is_owner else None,
        )


class WorkerOwnerResponse(BaseModel):
    """Worker profile view; private fields are included only when owner-authenticated."""

    model_config = ConfigDict(from_attributes=True)

    id: Optional[str] = None
    public_id: str
    name: str
    phone: Optional[str] = None
    show_phone_publicly: bool
    primary_trade: str
    skills: List[str]
    experience_years: Optional[int] = None
    location: str
    daily_rate_inr: Optional[int] = None
    bio: Optional[str] = None
    preferred_language: Literal["en", "hi", "mr"]
    is_demo: bool
    has_owner_access: bool = False
    created_at: datetime
    updated_at: datetime
    confirmed_project_count: int = 0
    submitted_project_count: int = 0
    projects: List[ProjectOwnerResponse] = Field(default_factory=list)

    @classmethod
    def from_worker(cls, worker: object, is_owner: bool = False) -> "WorkerOwnerResponse":
        """Build worker view; strips private fields unless is_owner is True."""
        raw_projects = list(getattr(worker, "projects", []) or [])
        sorted_projects = sorted(
            raw_projects,
            key=lambda proj: getattr(proj, "submitted_at"),
            reverse=True,
        )
        owner_projects = [
            ProjectOwnerResponse.from_project(project, is_owner=is_owner)
            for project in sorted_projects
        ]
        confirmed_count = sum(
            1 for project in owner_projects if project.status == "CLIENT_CONFIRMED"
        )
        submitted_count = sum(
            1 for project in owner_projects if project.status == "SUBMITTED"
        )
        show_phone = bool(getattr(worker, "show_phone_publicly", False))
        visible_phone = getattr(worker, "phone", None) if (is_owner or show_phone) else None
        return cls(
            id=getattr(worker, "id") if is_owner else None,
            public_id=getattr(worker, "public_id"),
            name=getattr(worker, "name"),
            phone=visible_phone,
            show_phone_publicly=show_phone,
            primary_trade=getattr(worker, "primary_trade"),
            skills=list(getattr(worker, "skills", []) or []),
            experience_years=getattr(worker, "experience_years", None),
            location=getattr(worker, "location"),
            daily_rate_inr=getattr(worker, "daily_rate_inr", None),
            bio=getattr(worker, "bio", None),
            preferred_language=getattr(worker, "preferred_language", "en"),
            is_demo=bool(getattr(worker, "is_demo", False)),
            has_owner_access=is_owner,
            created_at=getattr(worker, "created_at"),
            updated_at=getattr(worker, "updated_at"),
            confirmed_project_count=confirmed_count,
            submitted_project_count=submitted_count,
            projects=owner_projects,
        )


class WorkerCreatedResponse(WorkerOwnerResponse):
    """Returned once on worker creation with the raw owner capability token."""

    owner_access_token: str


class WorkerPublicResponse(BaseModel):
    """Public-safe worker profile allowlisting only public fields."""

    public_id: str
    name: str
    phone: Optional[str] = None
    show_phone_publicly: bool
    primary_trade: str
    skills: List[str]
    experience_years: Optional[int] = None
    location: str
    daily_rate_inr: Optional[int] = None
    bio: Optional[str] = None
    preferred_language: Literal["en", "hi", "mr"]
    is_demo: bool
    confirmed_project_count: int = 0
    submitted_project_count: int = 0
    projects: List[ProjectPublicResponse] = Field(default_factory=list)

    @classmethod
    def from_worker(cls, worker: object) -> "WorkerPublicResponse":
        """Build a strict allowlisted public representation from a Worker ORM instance."""
        raw_projects = [
            proj
            for proj in (getattr(worker, "projects", []) or [])
            if getattr(proj, "status", None) in ("SUBMITTED", "CLIENT_CONFIRMED")
        ]
        sorted_projects = sorted(
            raw_projects,
            key=lambda proj: getattr(proj, "submitted_at"),
            reverse=True,
        )
        public_projects = [
            ProjectPublicResponse.model_validate(project) for project in sorted_projects
        ]
        confirmed_count = sum(
            1 for project in public_projects if project.status == "CLIENT_CONFIRMED"
        )
        submitted_count = sum(
            1 for project in public_projects if project.status == "SUBMITTED"
        )
        show_phone = bool(getattr(worker, "show_phone_publicly", False))
        public_phone = getattr(worker, "phone", None) if show_phone else None

        return cls(
            public_id=getattr(worker, "public_id"),
            name=getattr(worker, "name"),
            phone=public_phone,
            show_phone_publicly=show_phone,
            primary_trade=getattr(worker, "primary_trade"),
            skills=list(getattr(worker, "skills", []) or []),
            experience_years=getattr(worker, "experience_years", None),
            location=getattr(worker, "location"),
            daily_rate_inr=getattr(worker, "daily_rate_inr", None),
            bio=getattr(worker, "bio", None),
            preferred_language=getattr(worker, "preferred_language", "en"),
            is_demo=bool(getattr(worker, "is_demo", False)),
            confirmed_project_count=confirmed_count,
            submitted_project_count=submitted_count,
            projects=public_projects,
        )


class MetadataSuggestionResponse(BaseModel):
    """AI-proposed project metadata (suggestion only; requires worker review)."""

    title: str
    trade_tag: str
    skills: List[str] = Field(default_factory=list)
    description: str
    needs_worker_review: bool = True
    fallback_used: bool = False
    notice: Optional[str] = None


class VerificationLinkResponse(BaseModel):
    """Single-use verification link returned once to the worker."""

    verification_url: str
    expires_at: datetime


class VerificationContextResponse(BaseModel):
    """Minimal project-specific context displayed to the confirming client."""

    project_id: str
    public_project_id: str
    worker_name: str
    worker_public_id: str
    title: str
    trade_tag: str
    description: str
    worker_context: Optional[str] = None
    image_paths: List[str] = Field(default_factory=list)
    status: Literal["SUBMITTED", "CLIENT_CONFIRMED", "DECLINED"]
    expires_at: datetime
    confirmed_at: Optional[datetime] = None
    is_expired: bool
    is_used: bool
    can_confirm: bool = False
    state_reason: Optional[Literal["ready", "expired", "already_used", "already_confirmed"]] = None
    is_demo: bool = False


class VerificationDecisionRequest(BaseModel):
    """Client confirmation or decline payload."""

    decision: Literal["confirm", "decline"]
    client_name: Optional[str] = Field(default=None, max_length=120)


class VerificationDecisionResponse(BaseModel):
    """Result of consuming a single-use verification link."""

    project_id: str
    status: Literal["SUBMITTED", "CLIENT_CONFIRMED", "DECLINED"]
    decision_recorded: Literal["CLIENT_CONFIRMED", "CLIENT_DECLINED"]
    confirmed_at: Optional[datetime] = None


class DiscoveryQueryRequest(BaseModel):
    """Natural-language customer search request."""

    query: str = Field(..., min_length=1, max_length=1000)


UrgencyLevel = Literal["normal", "urgent", "emergency"]


class ParsedRequirement(BaseModel):
    """Structured customer requirement extracted from natural language."""

    original_query: str = ""
    trade: Optional[str] = None
    required_skills: List[str] = Field(default_factory=list)
    problem_category: Optional[str] = None
    problem_summary: Optional[str] = None
    location: Optional[str] = None
    urgency: Optional[UrgencyLevel] = None
    budget_min_inr: Optional[int] = Field(default=None, ge=0)
    budget_inr: Optional[int] = Field(default=None, ge=0)
    missing_fields: List[str] = Field(default_factory=list)
    fallback_used: bool = False
    notice: Optional[str] = None


class DiscoveryMatchRequest(BaseModel):
    """Customer-approved structured requirement (or direct natural query fallback)."""

    original_query: Optional[str] = Field(default=None, max_length=1000)
    trade: Optional[str] = Field(default=None, max_length=80)
    required_skills: List[str] = Field(default_factory=list)
    problem_category: Optional[str] = Field(default=None, max_length=120)
    problem_summary: Optional[str] = Field(default=None, max_length=500)
    location: Optional[str] = Field(default=None, max_length=120)
    urgency: Optional[UrgencyLevel] = None
    budget_min_inr: Optional[int] = Field(default=None, ge=0, le=1000000)
    budget_inr: Optional[int] = Field(default=None, ge=0, le=1000000)
    query: Optional[str] = Field(default=None, max_length=1000)


class ScoreBreakdown(BaseModel):
    """Transparent per-factor breakdown of the deterministic match score (0-100 each)."""

    trade_skill_score: float = Field(..., ge=0, le=100)
    evidence_score: float = Field(..., ge=0, le=100)
    location_score: float = Field(..., ge=0, le=100)
    confirmed_history_score: float = Field(..., ge=0, le=100)
    experience_score: float = Field(..., ge=0, le=100)


class MatchedProjectEvidence(BaseModel):
    """Public-safe summary of a portfolio project supporting a worker match."""

    public_project_id: str
    title: str
    trade_tag: str
    status: Literal["SUBMITTED", "CLIENT_CONFIRMED"]
    image_path: Optional[str] = None
    matched_terms: List[str] = Field(default_factory=list)


class WorkerMatchItem(BaseModel):
    """Matched worker summary with deterministic, evidence-backed reasons."""

    worker_public_id: str
    name: str
    primary_trade: str
    location: str
    skills: List[str] = Field(default_factory=list)
    matched_skills: List[str] = Field(default_factory=list)
    experience_years: Optional[int] = None
    daily_rate_inr: Optional[int] = None
    confirmed_project_count: int
    submitted_project_count: int = 0
    phone: Optional[str] = None
    show_phone_publicly: bool = False
    is_demo: bool
    score: int = Field(..., ge=0, le=100)
    score_breakdown: ScoreBreakdown
    reasons: List[str] = Field(default_factory=list)
    evidence_project_ids: List[str] = Field(default_factory=list)
    relevant_projects: List[MatchedProjectEvidence] = Field(default_factory=list)


class DiscoveryMatchResponse(BaseModel):
    """Problem-first matching response."""

    parsed_requirement: ParsedRequirement
    matches: List[WorkerMatchItem] = Field(default_factory=list)
    no_match: bool
    location_considered: bool = False
    demo_data_included: bool = False
    empty_reason: Optional[str] = None
