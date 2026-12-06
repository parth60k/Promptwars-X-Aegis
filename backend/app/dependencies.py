from typing import Optional

from fastapi import Depends, Request
from sqlalchemy.orm import Session

from app.config import Settings, settings
from app.database import get_db
from app.services.auth import extract_optional_bearer_token, require_bearer_token


def get_app_settings() -> Settings:
    """Provide application settings dependency."""
    return settings


def get_db_session(db: Session = Depends(get_db)) -> Session:
    """Alias dependency for database sessions."""
    return db


def get_optional_bearer_token(request: Request) -> Optional[str]:
    """Extract optional Bearer token dependency."""
    return extract_optional_bearer_token(request)


def get_required_bearer_token(request: Request) -> str:
    """Require Bearer token dependency."""
    return require_bearer_token(request)
