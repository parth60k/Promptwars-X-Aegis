import re
from typing import List, Optional

from fastapi import HTTPException

_CONTROL_RE = re.compile(r"[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]+")


def clean_optional_text(
    value: Optional[str],
    max_len: Optional[int] = None,
    strip_control_chars: bool = False,
) -> Optional[str]:
    """Trim optional string input and return None when empty."""
    if value is None:
        return None
    cleaned = _CONTROL_RE.sub(" ", value) if strip_control_chars else value
    cleaned = re.sub(r"\s+", " ", cleaned).strip() if strip_control_chars else cleaned.strip()
    if not cleaned:
        return None
    return cleaned[:max_len] if max_len is not None else cleaned


def require_non_blank(
    value: Optional[str],
    field_name: str,
    max_len: Optional[int] = None,
) -> str:
    """Validate that a required string field is non-empty after stripping."""
    cleaned = clean_optional_text(value, max_len=max_len)
    if cleaned is None:
        raise HTTPException(
            status_code=422,
            detail=f"Field '{field_name}' cannot be empty.",
        )
    return cleaned


def dedupe_clean_skills(
    raw_skills: Optional[List[str]],
    *,
    lowercase: bool = False,
    max_items: Optional[int] = None,
    max_len: int = 80,
) -> List[str]:
    """Normalize and case-insensitively deduplicate a list of skill strings."""
    if not raw_skills:
        return []
    result: List[str] = []
    seen = set()
    for raw in raw_skills:
        cleaned = clean_optional_text(str(raw), max_len=max_len, strip_control_chars=True)
        if not cleaned:
            continue
        key = cleaned.lower()
        if key in seen:
            continue
        seen.add(key)
        result.append(key if lowercase else cleaned)
        if max_items is not None and len(result) >= max_items:
            break
    return result
