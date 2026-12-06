import hashlib
import hmac
import secrets
from typing import Optional, Tuple

from fastapi import HTTPException, Request, status

from app.models import Worker


def hash_token(raw_token: str) -> str:
    """Compute SHA-256 hex digest of a capability or verification token."""
    return hashlib.sha256(raw_token.encode("utf-8")).hexdigest()


def generate_capability_token() -> Tuple[str, str]:
    """Generate a high-entropy URL-safe token and its SHA-256 hash."""
    raw = secrets.token_urlsafe(32)
    return (raw, hash_token(raw))


def verify_token_hash(raw_token: str, expected_hash: Optional[str]) -> bool:
    """Constant-time verification of a raw token against a stored hash."""
    if not raw_token or not expected_hash:
        return False
    candidate_hash = hash_token(raw_token)
    return hmac.compare_digest(candidate_hash, expected_hash)


def extract_optional_bearer_token(request: Request) -> Optional[str]:
    """Extract Bearer token from Authorization header if provided."""
    auth_header = request.headers.get("authorization")
    if not auth_header:
        return None
    scheme, _, token = auth_header.partition(" ")
    if scheme.lower() != "bearer":
        return None
    stripped = token.strip()
    return stripped if stripped else None


def require_bearer_token(request: Request) -> str:
    """Require a valid Bearer Authorization header."""
    token = extract_optional_bearer_token(request)
    if not token:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Owner authorization token required.",
            headers={"WWW-Authenticate": "Bearer"},
        )
    return token


def is_worker_owner(worker: Worker, optional_token: Optional[str]) -> bool:
    """Return True only if optional_token matches the worker's stored owner_token_hash."""
    if not optional_token or not worker.owner_token_hash:
        return False
    return verify_token_hash(optional_token, worker.owner_token_hash)


def assert_worker_owner(worker: Worker, raw_token: str) -> None:
    """Enforce per-worker capability token ownership for mutating operations."""
    if not worker.owner_token_hash:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="This demo worker profile is read-only.",
        )
    if not verify_token_hash(raw_token, worker.owner_token_hash):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Invalid owner authorization token for this worker.",
        )
