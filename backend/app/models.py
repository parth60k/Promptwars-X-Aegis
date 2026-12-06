from datetime import datetime, timezone
from enum import Enum
from typing import List, Optional
from uuid import uuid4

from sqlalchemy import JSON, Boolean, DateTime, ForeignKey, Integer, String, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database import Base


def utc_now() -> datetime:
    """Return current UTC timestamp."""
    return datetime.now(timezone.utc)


def as_utc(dt: datetime) -> datetime:
    """Normalize naive SQLite datetimes or non-UTC datetimes to UTC."""
    if dt.tzinfo is None:
        return dt.replace(tzinfo=timezone.utc)
    return dt.astimezone(timezone.utc)


def new_uuid() -> str:
    """Generate a string UUID4 primary key."""
    return str(uuid4())


class ProjectStatus(str, Enum):
    SUBMITTED = "SUBMITTED"
    CLIENT_CONFIRMED = "CLIENT_CONFIRMED"
    DECLINED = "DECLINED"


class VerificationEventType(str, Enum):
    CLIENT_CONFIRMED = "CLIENT_CONFIRMED"
    CLIENT_DECLINED = "CLIENT_DECLINED"


class Worker(Base):
    """Worker profile stored in SQLite."""

    __tablename__ = "workers"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_uuid)
    public_id: Mapped[str] = mapped_column(String(32), unique=True, index=True, nullable=False)
    name: Mapped[str] = mapped_column(String(120), nullable=False)
    phone: Mapped[Optional[str]] = mapped_column(String(32), nullable=True)
    show_phone_publicly: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    primary_trade: Mapped[str] = mapped_column(String(80), index=True, nullable=False)
    skills: Mapped[List[str]] = mapped_column(JSON, default=list, nullable=False)
    experience_years: Mapped[Optional[int]] = mapped_column(Integer, nullable=True)
    location: Mapped[str] = mapped_column(String(120), index=True, nullable=False)
    daily_rate_inr: Mapped[Optional[int]] = mapped_column(Integer, nullable=True)
    bio: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    preferred_language: Mapped[str] = mapped_column(String(8), default="en", nullable=False)
    owner_token_hash: Mapped[Optional[str]] = mapped_column(String(128), nullable=True)
    is_demo: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utc_now, nullable=False)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=utc_now, onupdate=utc_now, nullable=False
    )

    projects: Mapped[List["PortfolioProject"]] = relationship(
        "PortfolioProject",
        back_populates="worker",
        cascade="all, delete-orphan",
    )


class PortfolioProject(Base):
    """Worker-submitted portfolio project record."""

    __tablename__ = "portfolio_projects"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_uuid)
    public_project_id: Mapped[str] = mapped_column(String(32), unique=True, index=True, nullable=False)
    worker_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("workers.id", ondelete="CASCADE"), index=True, nullable=False
    )
    title: Mapped[str] = mapped_column(String(200), nullable=False)
    trade_tag: Mapped[str] = mapped_column(String(80), nullable=False)
    skills: Mapped[List[str]] = mapped_column(JSON, default=list, nullable=False)
    description: Mapped[str] = mapped_column(Text, nullable=False)
    worker_context: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    image_paths: Mapped[List[str]] = mapped_column(JSON, default=list, nullable=False)
    before_image_path: Mapped[Optional[str]] = mapped_column(String(500), nullable=True)
    after_image_path: Mapped[Optional[str]] = mapped_column(String(500), nullable=True)
    status: Mapped[str] = mapped_column(String(32), default=ProjectStatus.SUBMITTED.value, nullable=False)
    ai_assisted: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    is_demo: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    submitted_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utc_now, nullable=False)
    confirmed_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)
    client_name: Mapped[Optional[str]] = mapped_column(String(120), nullable=True)

    worker: Mapped["Worker"] = relationship("Worker", back_populates="projects")
    verification_request: Mapped[Optional["VerificationRequest"]] = relationship(
        "VerificationRequest",
        back_populates="project",
        uselist=False,
        cascade="all, delete-orphan",
    )
    verification_events: Mapped[List["VerificationEvent"]] = relationship(
        "VerificationEvent",
        back_populates="project",
        cascade="all, delete-orphan",
    )


class VerificationRequest(Base):
    """Single-use, expiring verification token record (stores hash only)."""

    __tablename__ = "verification_requests"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_uuid)
    project_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("portfolio_projects.id", ondelete="CASCADE"), unique=True, index=True, nullable=False
    )
    token_hash: Mapped[str] = mapped_column(String(128), unique=True, index=True, nullable=False)
    expires_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    used_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utc_now, nullable=False)

    project: Mapped["PortfolioProject"] = relationship("PortfolioProject", back_populates="verification_request")


class VerificationEvent(Base):
    """Immutable audit log of project-level client confirmation/decline actions."""

    __tablename__ = "verification_events"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_uuid)
    project_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("portfolio_projects.id", ondelete="CASCADE"), index=True, nullable=False
    )
    event_type: Mapped[str] = mapped_column(String(32), nullable=False)
    client_name: Mapped[Optional[str]] = mapped_column(String(120), nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utc_now, nullable=False)
    source: Mapped[str] = mapped_column(String(64), default="public_verification_link", nullable=False)

    project: Mapped["PortfolioProject"] = relationship("PortfolioProject", back_populates="verification_events")
