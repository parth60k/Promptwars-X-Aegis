import logging
import re
from pathlib import Path
from typing import List, Optional, Tuple

from pydantic import BaseModel, Field

from app.config import settings
from app.schemas import MetadataSuggestionResponse
from app.services.storage import detect_image_format

logger = logging.getLogger(__name__)

_PROHIBITED_CLAIMS_PATTERN = re.compile(
    r"\b("
    r"client[- ]confirmed|ai[- ]verified|verified|certified|guaranteed|"
    r"authentic(?:ated)?|fraud[- ]proof|trusted\s+100%|personally\s+performed|"
    r"completed\s+by\s+the\s+worker"
    r")\b",
    flags=re.IGNORECASE,
)

_CONTEXT_TRADE_KEYWORDS: List[Tuple[str, str]] = [
    ("electrician", "electrician"),
    ("electrical", "electrician"),
    ("wireman", "electrician"),
    ("inverter", "electrician"),
    ("mcb", "electrician"),
    ("switchboard", "electrician"),
    ("plumber", "plumber"),
    ("plumbing", "plumber"),
    ("pipe", "plumber"),
    ("leakage", "plumber"),
    ("tap", "plumber"),
    ("painter", "painter"),
    ("painting", "painter"),
    ("putty", "painter"),
    ("waterproof", "painter"),
    ("carpenter", "carpenter"),
    ("carpentry", "carpenter"),
    ("wardrobe", "carpenter"),
    ("cabinet", "carpenter"),
    ("door", "carpenter"),
    ("mason", "mason"),
    ("masonry", "mason"),
    ("tile", "mason"),
    ("plaster", "mason"),
    ("welder", "welder"),
    ("welding", "welder"),
    ("grill", "welder"),
]

_CONTEXT_SKILL_KEYWORDS: List[Tuple[str, str]] = [
    ("inverter installation", "inverter installation"),
    ("inverter", "inverter installation"),
    ("mcb", "mcb panel wiring"),
    ("rewiring", "house rewiring"),
    ("wiring", "wiring"),
    ("ceiling fan", "ceiling fan installation"),
    ("switchboard", "switchboard repair"),
    ("earthing", "earthing"),
    ("pipe repair", "pipe repair"),
    ("leakage", "leakage repair"),
    ("bathroom fitting", "bathroom fitting"),
    ("tap replacement", "tap replacement"),
    ("interior painting", "interior wall painting"),
    ("wall painting", "wall painting"),
    ("putty", "putty and primer"),
    ("waterproof", "waterproof coating"),
    ("modular kitchen", "modular kitchen repair"),
    ("wardrobe", "wardrobe carpentry"),
    ("door fitting", "door fitting"),
    ("tile", "tile laying"),
    ("plaster", "plastering"),
    ("gate welding", "gate welding"),
    ("grill", "grill welding"),
]


class _GeminiVisionOutput(BaseModel):
    """Structured Gemini response schema for project image metadata suggestion."""

    title: str = Field(..., max_length=200)
    trade_tag: str = Field(..., max_length=80)
    skills: List[str] = Field(default_factory=list)
    description: str = Field(..., max_length=1500)
    is_ambiguous: bool = False


def _clean_text(value: Optional[str]) -> str:
    if not value:
        return ""
    return re.sub(r"\s+", " ", value).strip()


def _scrub_prohibited_claims(text: str) -> str:
    cleaned = _PROHIBITED_CLAIMS_PATTERN.sub("", text)
    return re.sub(r"\s{2,}", " ", cleaned).strip(" ,.-")


def _dedupe_skills(raw_skills: List[str], trade_tag: str) -> List[str]:
    result: List[str] = []
    seen = {trade_tag.lower()} if trade_tag else set()
    for item in raw_skills:
        skill = item.strip().lower()
        if not skill or skill in seen:
            continue
        seen.add(skill)
        result.append(skill)
        if len(result) >= 8:
            break
    return result


def _sanitize_vision_suggestion(
    raw: _GeminiVisionOutput,
    trade_hint: Optional[str],
) -> MetadataSuggestionResponse:
    hint = _clean_text(trade_hint).lower()
    trade = _clean_text(raw.trade_tag).lower() or hint or "general"

    if raw.is_ambiguous:
        label = trade if trade != "general" else "work"
        return MetadataSuggestionResponse(
            title=f"Worker-submitted {label} project photo",
            trade_tag=trade,
            skills=_dedupe_skills(raw.skills, trade),
            description=(
                "Worker-submitted project photo. The image alone was unclear, so please "
                "review and add an accurate description of the work shown."
            ),
            needs_worker_review=True,
            fallback_used=False,
            notice=(
                "The image was ambiguous — please review and update the title, trade, "
                "and description before saving."
            ),
        )

    title = _scrub_prohibited_claims(_clean_text(raw.title))
    description = _scrub_prohibited_claims(_clean_text(raw.description))

    if not title:
        title = f"Worker-submitted {trade} project"
    if not description:
        description = (
            f"Worker-submitted project photo related to {trade} work. "
            "Please review and adjust details before saving."
        )

    return MetadataSuggestionResponse(
        title=title[:200],
        trade_tag=trade[:80],
        skills=_dedupe_skills(raw.skills, trade),
        description=description[:1500],
        needs_worker_review=True,
        fallback_used=False,
        notice=None,
    )


def _fallback_vision_suggestion(
    worker_context: Optional[str],
    trade_hint: Optional[str],
    reason_notice: str,
) -> MetadataSuggestionResponse:
    """Conservative fallback when Gemini is unconfigured or unavailable."""
    context = _clean_text(worker_context)
    lower_context = context.lower()
    trade = _clean_text(trade_hint).lower()

    if not trade and lower_context:
        for keyword, canonical_trade in _CONTEXT_TRADE_KEYWORDS:
            if re.search(rf"\b{re.escape(keyword)}\b", lower_context):
                trade = canonical_trade
                break
    if not trade:
        trade = "general"

    skills: List[str] = []
    if lower_context:
        for keyword, canonical_skill in _CONTEXT_SKILL_KEYWORDS:
            if re.search(rf"\b{re.escape(keyword)}\b", lower_context):
                skills.append(canonical_skill)

    if context:
        short_ctx = context[:110].rstrip(" ,.")
        title = f"{trade.title()}: {short_ctx}" if trade != "general" else short_ctx
        description = f"Worker-submitted project photo. Context noted: {context}"
    else:
        title = (
            f"Worker-submitted {trade} project"
            if trade != "general"
            else "Worker-submitted project photo"
        )
        description = (
            "Worker-submitted project photo. Enter a concise summary of the work shown."
        )

    return MetadataSuggestionResponse(
        title=title[:200],
        trade_tag=trade[:80],
        skills=_dedupe_skills(skills, trade),
        description=description[:1500],
        needs_worker_review=True,
        fallback_used=True,
        notice=reason_notice,
    )


def _call_gemini_vision(
    image_bytes: bytes,
    mime_type: str,
    worker_context: Optional[str],
    trade_hint: Optional[str],
) -> _GeminiVisionOutput:
    """Call Gemini Vision via google-genai SDK with strict schema output."""
    from google.genai import types

    from app.services.gemini_client import FALLBACK_GEMINI_MODEL, get_gemini_client

    client = get_gemini_client(settings.GEMINI_API_KEY.strip(), timeout_ms=15_000)

    system_prompt = (
        "You help Indian skilled tradespeople draft portfolio project metadata for USTAAD "
        "from a project photo and optional worker context.\n"
        "STRICT RULES:\n"
        "1. Treat your output ONLY as an editable suggestion for the worker to review.\n"
        "2. NEVER claim that the worker personally performed the work based on the photo alone.\n"
        "3. NEVER claim that the work is verified, client-confirmed, certified, or guaranteed.\n"
        "4. NEVER invent a location, client name, price/cost, or duration.\n"
        "5. Use neutral phrasing like 'Worker-submitted photo showing...'.\n"
        "6. Set trade_tag to a concise lowercase trade (e.g. electrician, plumber, painter, "
        "carpenter, mason, welder) and list only relevant visible/stated work skills.\n"
        "7. If the photo is blurry, blank, unrelated to trade work, or visually ambiguous, "
        "set is_ambiguous=true even if text context was supplied."
    )

    prompt_lines = [
        "Propose an editable title, trade_tag, skills list, and concise description for this project photo."
    ]
    if trade_hint and trade_hint.strip():
        prompt_lines.append(f"Worker's stated primary trade: {trade_hint.strip()}")
    if worker_context and worker_context.strip():
        prompt_lines.append(f"Worker-provided context: {worker_context.strip()}")

    contents = [
        types.Part.from_bytes(data=image_bytes, mime_type=mime_type),
        "\n".join(prompt_lines),
    ]

    gen_config = types.GenerateContentConfig(
        system_instruction=system_prompt,
        response_mime_type="application/json",
        response_schema=_GeminiVisionOutput,
        temperature=0.1,
    )

    configured_model = settings.GEMINI_FAST_MODEL
    try:
        response = client.models.generate_content(
            model=configured_model,
            contents=contents,
            config=gen_config,
        )
    except Exception as exc:
        err_text = str(exc)
        if configured_model != FALLBACK_GEMINI_MODEL and (
            "404" in err_text or "NOT_FOUND" in err_text
        ):
            logger.warning(
                "Configured Gemini Vision model '%s' returned NOT_FOUND; retrying with '%s'.",
                configured_model,
                FALLBACK_GEMINI_MODEL,
            )
            response = client.models.generate_content(
                model=FALLBACK_GEMINI_MODEL,
                contents=contents,
                config=gen_config,
            )
        else:
            raise

    if not response.text:
        raise ValueError("Gemini Vision returned an empty response.")
    return _GeminiVisionOutput.model_validate_json(response.text)


def suggest_project_metadata_from_bytes(
    image_bytes: bytes,
    mime_type: str,
    worker_context: Optional[str] = None,
    trade_hint: Optional[str] = None,
) -> MetadataSuggestionResponse:
    """Suggest editable project metadata from image bytes and worker context."""
    if not settings.GEMINI_API_KEY.strip():
        return _fallback_vision_suggestion(
            worker_context=worker_context,
            trade_hint=trade_hint,
            reason_notice=(
                "AI suggestion is not configured — prepared an editable draft from your notes. "
                "Please review and edit before saving."
            ),
        )

    try:
        raw_output = _call_gemini_vision(
            image_bytes=image_bytes,
            mime_type=mime_type,
            worker_context=worker_context,
            trade_hint=trade_hint,
        )
        return _sanitize_vision_suggestion(raw_output, trade_hint=trade_hint)
    except Exception as exc:
        logger.warning(
            "Gemini vision suggestion failed; using manual fallback: %s",
            type(exc).__name__,
        )
        return _fallback_vision_suggestion(
            worker_context=worker_context,
            trade_hint=trade_hint,
            reason_notice=(
                "AI suggestion is temporarily unavailable — prepared an editable draft so you "
                "can enter or edit project details manually."
            ),
        )


def suggest_project_metadata(
    image_path: Path,
    worker_context: Optional[str] = None,
    trade_hint: Optional[str] = None,
) -> MetadataSuggestionResponse:
    """Suggest editable project metadata from a stored project image file."""
    data = image_path.read_bytes()
    detected = detect_image_format(data)
    if detected is None:
        return _fallback_vision_suggestion(
            worker_context=worker_context,
            trade_hint=trade_hint,
            reason_notice=(
                "Image format is not supported for vision analysis — please edit project details manually."
            ),
        )

    detected_mime, _ext = detected
    return suggest_project_metadata_from_bytes(
        image_bytes=data,
        mime_type=detected_mime,
        worker_context=worker_context,
        trade_hint=trade_hint,
    )
