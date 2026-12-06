import secrets
from pathlib import Path
from typing import Optional, Tuple

from fastapi import HTTPException, UploadFile, status

from app.config import settings


def detect_image_format(data: bytes) -> Optional[Tuple[str, str]]:
    """Inspect binary magic headers to identify JPEG, PNG, or WebP images.

    Ignores client-supplied filenames and MIME headers.
    """
    if len(data) >= 12 and data[:3] == b"\xff\xd8\xff":
        return ("image/jpeg", ".jpg")

    if (
        len(data) >= 24
        and data[:8] == b"\x89PNG\r\n\x1a\n"
        and data[12:16] == b"IHDR"
    ):
        return ("image/png", ".png")

    if (
        len(data) >= 16
        and data[:4] == b"RIFF"
        and data[8:12] == b"WEBP"
        and data[12:15] == b"VP8"
    ):
        return ("image/webp", ".webp")

    return None


async def validate_upload_image(
    upload: UploadFile,
    max_mb: Optional[int] = None,
) -> Tuple[bytes, str, str]:
    """Read, size-check, and magic-byte-validate an uploaded image file."""
    limit_mb = max_mb if max_mb is not None else settings.MAX_UPLOAD_MB
    max_bytes = limit_mb * 1024 * 1024

    try:
        data = await upload.read(max_bytes + 1)
    finally:
        await upload.close()

    if len(data) == 0:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Uploaded image file is empty.",
        )

    if len(data) > max_bytes:
        raise HTTPException(
            status_code=413,
            detail=f"Image exceeds {limit_mb} MB size limit.",
        )

    detected = detect_image_format(data)
    if detected is None:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Unsupported or invalid image file. Please upload a valid JPEG, PNG, or WebP photo.",
        )

    detected_mime, canonical_ext = detected
    return (data, detected_mime, canonical_ext)


def save_validated_image(data: bytes, ext: str) -> Tuple[str, Path]:
    """Persist validated image bytes under a random server-side filename."""
    projects_dir = (settings.upload_path / "projects").resolve()
    projects_dir.mkdir(parents=True, exist_ok=True)

    safe_ext = ext if ext in (".jpg", ".png", ".webp") else ".bin"
    if safe_ext == ".bin":
        raise ValueError("Unsupported canonical extension.")

    filename = f"{secrets.token_hex(16)}{safe_ext}"
    dest = (projects_dir / filename).resolve()
    upload_root = settings.upload_path.resolve()
    if not dest.is_relative_to(upload_root):
        raise ValueError("Resolved upload path escapes configured upload root.")

    dest.write_bytes(data)
    return (f"/uploads/projects/{filename}", dest)


def resolve_stored_upload_url(url_path: str) -> Path:
    """Resolve a stored /uploads/... URL to an existing local file inside upload_path."""
    cleaned = url_path.strip()
    if not cleaned.startswith("/uploads/"):
        raise ValueError("Invalid stored upload URL.")

    rel_part = cleaned[len("/uploads/"):].lstrip("/")
    if not rel_part or ".." in Path(rel_part).parts:
        raise ValueError("Unsafe upload path reference.")

    upload_root = settings.upload_path.resolve()
    resolved = (upload_root / rel_part).resolve()
    if not resolved.is_relative_to(upload_root):
        raise ValueError("Resolved upload path escapes configured upload root.")

    if not resolved.is_file():
        raise FileNotFoundError("Stored image file was not found.")

    return resolved
