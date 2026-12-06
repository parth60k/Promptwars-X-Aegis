import logging
import re
from typing import Dict, List, Optional, Tuple

from pydantic import BaseModel, Field

from app.config import settings
from app.schemas import VoiceExtractResponse, WorkerProfileDraft

logger = logging.getLogger(__name__)

CORE_REVIEW_FIELDS = ["name", "primary_trade", "skills", "experience_years", "location"]
FALLBACK_GEMINI_MODEL = "gemini-3.5-flash-lite"

_DEVANAGARI_DIGITS = str.maketrans("०१२३४५६७८९", "0123456789")

_NUMBER_WORDS: Dict[str, int] = {
    "zero": 0,
    "one": 1,
    "two": 2,
    "three": 3,
    "four": 4,
    "five": 5,
    "six": 6,
    "seven": 7,
    "eight": 8,
    "nine": 9,
    "ten": 10,
    "eleven": 11,
    "twelve": 12,
    "thirteen": 13,
    "fourteen": 14,
    "fifteen": 15,
    "sixteen": 16,
    "seventeen": 17,
    "eighteen": 18,
    "nineteen": 19,
    "twenty": 20,
    "twenty-five": 25,
    "thirty": 30,
    "forty": 40,
    "fifty": 50,
    # Romanized Hindi / Marathi numbers
    "ek": 1,
    "do": 2,
    "don": 2,
    "teen": 3,
    "char": 4,
    "paanch": 5,
    "panch": 5,
    "chhe": 6,
    "che": 6,
    "saha": 6,
    "saat": 7,
    "aath": 8,
    "ath": 8,
    "nau": 9,
    "das": 10,
    "daha": 10,
    "gyarah": 11,
    "akara": 11,
    "barah": 12,
    "bara": 12,
    "pandrah": 15,
    "pandhra": 15,
    "bees": 20,
    "vees": 20,
    # Devanagari Hindi / Marathi numbers
    "एक": 1,
    "दो": 2,
    "दोन": 2,
    "तीन": 3,
    "चार": 4,
    "पाच": 5,
    "पांच": 5,
    "सहा": 6,
    "छह": 6,
    "सात": 7,
    "आठ": 8,
    "नऊ": 9,
    "नौ": 9,
    "दस": 10,
    "दहा": 10,
    "ग्यारह": 11,
    "अकरा": 11,
    "बारह": 12,
    "बारा": 12,
    "पंद्रह": 15,
    "पंधरा": 15,
    "बीस": 20,
    "वीस": 20,
}

_TRADE_CANONICAL_MAP: Dict[str, str] = {
    "electrician": "electrician",
    "electrical": "electrician",
    "wireman": "electrician",
    "plumber": "plumber",
    "plumbing": "plumber",
    "painter": "painter",
    "painting": "painter",
    "carpenter": "carpenter",
    "carpentry": "carpenter",
    "mason": "mason",
    "masonry": "mason",
    "welder": "welder",
    "welding": "welder",
    "ac technician": "ac technician",
    "ac mechanic": "ac technician",
}

_TRADE_SYNONYMS: List[Tuple[str, str]] = [
    ("ac technician", "ac technician"),
    ("ac mechanic", "ac technician"),
    ("electrician", "electrician"),
    ("wireman", "electrician"),
    ("bijli ka kaam", "electrician"),
    ("इलेक्ट्रीशियन", "electrician"),
    ("इलेक्ट्रिशियन", "electrician"),
    ("वायरमन", "electrician"),
    ("विजतंत्री", "electrician"),
    ("plumber", "plumber"),
    ("प्लंबर", "plumber"),
    ("नळ कारागीर", "plumber"),
    ("नल कारीगर", "plumber"),
    ("painter", "painter"),
    ("पेंटर", "painter"),
    ("रंगकाम", "painter"),
    ("रंगारी", "painter"),
    ("carpenter", "carpenter"),
    ("sutar", "carpenter"),
    ("कारपेंटर", "carpenter"),
    ("सुतार", "carpenter"),
    ("बढ़ई", "carpenter"),
    ("mason", "mason"),
    ("mistri", "mason"),
    ("मिस्त्री", "mason"),
    ("गवंडी", "mason"),
    ("राजमिस्त्री", "mason"),
    ("welder", "welder"),
    ("वेल्डर", "welder"),
    ("वेल्डिंग", "welder"),
]

# Longer / more specific phrases are matched first; matched spans are masked so
# generic sub-phrases do not duplicate specific skills unless mentioned separately.
_EXPLICIT_SKILL_PHRASES: List[Tuple[str, str]] = [
    ("inverter installation", "inverter installation"),
    ("mcb panel wiring", "mcb panel wiring"),
    ("mcb installation", "mcb installation"),
    ("mcb fitting", "mcb installation"),
    ("switchboard repair", "switchboard repair"),
    ("switchboard fitting", "switchboard repair"),
    ("house rewiring", "house rewiring"),
    ("house wiring", "house wiring"),
    ("ceiling fan installation", "ceiling fan installation"),
    ("ceiling fan", "ceiling fan installation"),
    ("led lighting", "led lighting"),
    ("earthing", "earthing"),
    ("inverter", "inverter installation"),
    ("switchboard", "switchboard repair"),
    ("wiring", "wiring"),
    ("mcb", "mcb panel wiring"),
    ("वायरिंग", "wiring"),
    ("स्विचबोर्ड", "switchboard repair"),
    ("इन्व्हर्टर", "inverter installation"),
    ("pipe repair", "pipe repair"),
    ("pipe leakage", "pipe repair"),
    ("bathroom fitting", "bathroom fitting"),
    ("tap replacement", "tap replacement"),
    ("tap fitting", "tap replacement"),
    ("sink fitting", "sink fitting"),
    ("leakage repair", "leakage repair"),
    ("पाईप दुरुस्ती", "pipe repair"),
    ("पाइप रिपेयर", "pipe repair"),
    ("नळ बसवणे", "tap replacement"),
    ("नल फिटिंग", "tap replacement"),
    ("लीकेज दुरुस्ती", "leakage repair"),
    ("interior wall painting", "interior wall painting"),
    ("interior painting", "interior wall painting"),
    ("wall painting", "wall painting"),
    ("putty and primer", "putty and primer"),
    ("waterproof coating", "waterproof coating"),
    ("waterproofing", "waterproof coating"),
    ("putty", "putty and primer"),
    ("primer", "putty and primer"),
    ("modular kitchen", "modular kitchen repair"),
    ("wardrobe carpentry", "wardrobe carpentry"),
    ("wardrobe", "wardrobe carpentry"),
    ("door fitting", "door fitting"),
    ("दरवाजा फिटिंग", "door fitting"),
    ("tile laying", "tile laying"),
    ("tiling", "tile laying"),
    ("plastering", "plastering"),
    ("gate welding", "gate welding"),
    ("grill welding", "grill welding"),
    ("ac repair", "ac repair"),
    ("ac gas refilling", "ac gas refilling"),
]

_KNOWN_LOCALITIES: List[Tuple[str, str]] = [
    ("viman nagar", "Viman Nagar"),
    ("shivajinagar", "Shivajinagar"),
    ("pradhikaran", "Pradhikaran"),
    ("chinchwad", "Chinchwad"),
    ("चिंचवड", "Chinchwad"),
    ("hinjewadi", "Hinjewadi"),
    ("हिंजवडी", "Hinjewadi"),
    ("akurdi", "Akurdi"),
    ("आकुर्डी", "Akurdi"),
    ("nigdi", "Nigdi"),
    ("निगडी", "Nigdi"),
    ("wakad", "Wakad"),
    ("वाकड", "Wakad"),
    ("ravet", "Ravet"),
    ("रावेत", "Ravet"),
    ("pimpri", "Pimpri"),
    ("पिंपरी", "Pimpri"),
    ("bhosari", "Bhosari"),
    ("भोसरी", "Bhosari"),
    ("aundh", "Aundh"),
    ("औंध", "Aundh"),
    ("baner", "Baner"),
    ("बाणेर", "Baner"),
    ("kothrud", "Kothrud"),
    ("कोथरूड", "Kothrud"),
    ("hadapsar", "Hadapsar"),
    ("हडपसर", "Hadapsar"),
    ("pune", "Pune"),
    ("पुणे", "Pune"),
    ("nashik", "Nashik"),
    ("नाशिक", "Nashik"),
    ("mumbai", "Mumbai"),
    ("मुंबई", "Mumbai"),
]

_SPOKEN_LANGUAGE_RULES: List[Tuple[str, str]] = [
    ("english", "English"),
    ("अंग्रेजी", "English"),
    ("अंग्रेज़ी", "English"),
    ("इंग्रजी", "English"),
    ("hindi", "Hindi"),
    ("हिंदी", "Hindi"),
    ("हिन्दी", "Hindi"),
    ("marathi", "Marathi"),
    ("मराठी", "Marathi"),
]

_LANGUAGE_CANONICAL_MAP: Dict[str, str] = {
    "en": "English",
    "english": "English",
    "hi": "Hindi",
    "hindi": "Hindi",
    "mr": "Marathi",
    "marathi": "Marathi",
}

_NON_NAME_WORDS = {
    "a",
    "an",
    "the",
    "electrician",
    "plumber",
    "painter",
    "carpenter",
    "mason",
    "welder",
    "worker",
    "from",
    "in",
    "working",
    "here",
    "hindi",
    "marathi",
    "english",
    "pichle",
    "pichhle",
}


class _GeminiVoiceOutput(BaseModel):
    """Structured Gemini response schema for voice/transcript extraction."""

    transcript: Optional[str] = None
    name: Optional[str] = None
    primary_trade: Optional[str] = None
    skills: List[str] = Field(default_factory=list)
    experience_years: Optional[int] = Field(default=None, ge=0, le=70)
    location: Optional[str] = None
    daily_rate_inr: Optional[int] = Field(default=None, ge=0)
    bio: Optional[str] = None
    spoken_languages: List[str] = Field(default_factory=list)


def _clean_optional_str(value: Optional[str]) -> Optional[str]:
    if value is None:
        return None
    cleaned = re.sub(r"\s+", " ", value).strip()
    return cleaned if cleaned else None


def _normalize_languages(raw_languages: List[str]) -> List[str]:
    result: List[str] = []
    seen = set()
    for raw in raw_languages or []:
        cleaned = _clean_optional_str(str(raw))
        if not cleaned:
            continue
        canonical = _LANGUAGE_CANONICAL_MAP.get(cleaned.lower(), cleaned.title())
        key = canonical.lower()
        if key not in seen:
            seen.add(key)
            result.append(canonical)
    return result


def _normalize_draft(
    draft: WorkerProfileDraft,
    preferred_language: str,
) -> WorkerProfileDraft:
    lang = preferred_language if preferred_language in ("en", "hi", "mr") else "en"
    trade = _clean_optional_str(draft.primary_trade)
    if trade is not None:
        lowered_trade = trade.lower()
        trade = _TRADE_CANONICAL_MAP.get(lowered_trade, lowered_trade)

    deduped_skills: List[str] = []
    seen = set()
    for raw_skill in draft.skills:
        skill = re.sub(r"\s+", " ", raw_skill).strip().lower()
        if not skill or skill in seen:
            continue
        seen.add(skill)
        deduped_skills.append(skill)

    spoken_languages = _normalize_languages(draft.spoken_languages)

    return WorkerProfileDraft(
        name=_clean_optional_str(draft.name),
        primary_trade=trade,
        skills=deduped_skills,
        experience_years=draft.experience_years,
        location=_clean_optional_str(draft.location),
        daily_rate_inr=draft.daily_rate_inr,
        bio=_clean_optional_str(draft.bio),
        preferred_language=lang,  # type: ignore[arg-type]
        spoken_languages=spoken_languages,
    )


def _text_has_any_number(text: str) -> bool:
    normalized = text.translate(_DEVANAGARI_DIGITS).lower()
    if re.search(r"\d", normalized):
        return True
    for word in _NUMBER_WORDS:
        if re.search(rf"(?<!\w){re.escape(word)}(?!\w)", normalized):
            return True
    return False


def _location_is_grounded(location: Optional[str], transcript: str) -> Optional[str]:
    if not location:
        return None
    lowered_transcript = transcript.lower()
    lowered_loc = location.lower()
    if lowered_loc in lowered_transcript:
        return location
    for key, canonical in _KNOWN_LOCALITIES:
        if canonical.lower() == lowered_loc and (
            key in lowered_transcript or key in transcript
        ):
            return canonical
    return None


def _enforce_transcript_grounding(
    draft: WorkerProfileDraft,
    transcript: Optional[str],
) -> WorkerProfileDraft:
    """Prevent model hallucinations when a transcript is available for verification."""
    trade = draft.primary_trade.lower() if draft.primary_trade else None
    filtered_skills = [
        skill for skill in draft.skills if skill and skill.lower() != trade
    ]

    experience_years = draft.experience_years
    daily_rate_inr = draft.daily_rate_inr
    location = draft.location

    if transcript and transcript.strip():
        if not _text_has_any_number(transcript):
            experience_years = None
            daily_rate_inr = None
        if location:
            location = _location_is_grounded(location, transcript)

    return WorkerProfileDraft(
        name=draft.name,
        primary_trade=draft.primary_trade,
        skills=filtered_skills,
        experience_years=experience_years,
        location=location,
        daily_rate_inr=daily_rate_inr,
        bio=draft.bio,
        preferred_language=draft.preferred_language,
        spoken_languages=draft.spoken_languages,
    )


def compute_missing_fields(draft: WorkerProfileDraft) -> List[str]:
    """Identify core review fields that remain empty after extraction."""
    missing: List[str] = []
    if not draft.name:
        missing.append("name")
    if not draft.primary_trade:
        missing.append("primary_trade")
    if not draft.skills:
        missing.append("skills")
    if draft.experience_years is None:
        missing.append("experience_years")
    if not draft.location:
        missing.append("location")
    return missing


def _parse_number_token(token: str) -> Optional[int]:
    cleaned = token.strip().translate(_DEVANAGARI_DIGITS).lower()
    if cleaned.isdigit():
        return int(cleaned)
    return _NUMBER_WORDS.get(cleaned)


def _extract_spoken_languages_from_text(text: str) -> List[str]:
    lowered = text.lower()
    found: List[str] = []
    for token, canonical in _SPOKEN_LANGUAGE_RULES:
        matched = (
            bool(re.search(rf"\b{re.escape(token)}\b", lowered))
            if token.isascii()
            else token in text
        )
        if matched and canonical not in found:
            found.append(canonical)
    return found


def _fallback_extract_from_transcript(
    transcript: str,
    preferred_language: str,
) -> WorkerProfileDraft:
    """Deterministic multilingual extractor supporting EN, HI, MR, and Hinglish without inventing fields."""
    text = transcript.strip()
    ascii_text = text.translate(_DEVANAGARI_DIGITS)
    lower_text = ascii_text.lower()

    # 1. Name (explicit self-introductions in English, Devanagari HI/MR, and Romanized HI/MR)
    name: Optional[str] = None
    name_patterns = [
        r"(?:my name is|name is)\s+([A-Za-z][A-Za-z.\s]{0,35}?)(?=[,.!?]|$|\s+(?:and|i\b|from|in|with)\b)",
        r"(?:mera\s+naam|mera\s+name|majhe\s+naav|majha\s+naav|maza\s+naav|maazha\s+naav)\s+([A-Za-z][A-Za-z.\s]{0,35}?)(?=\s+(?:hai|aahe|ahe|hoon|hu)\b|[,.!?]|$)",
        r"(?:i am|i'm)\s+(?!a\b|an\b|the\b|from\b|in\b|working\b)([A-Z][a-zA-Z]{1,25}(?:\s+[A-Z][a-zA-Z]{1,25})?)(?=[,.!?]|$|\s+(?:and|from|in|with)\b)",
        r"(?:मेरा नाम|माझे नाव|माझं नाव)\s+([^\s,।.!?]+(?:\s+(?!(?:है|आहे|हैं)(?:[।,.!?\s]|$))[^\s,।.!?]+)?)(?=\s+(?:है|आहे|हैं)(?:[।,.!?\s]|$)|[।,.!?]|$)",
    ]
    for pattern in name_patterns:
        match = re.search(pattern, ascii_text, flags=re.IGNORECASE)
        if match:
            candidate = match.group(1).strip(" .,!?।")
            first_word = candidate.split()[0].lower() if candidate else ""
            if candidate and first_word not in _NON_NAME_WORDS:
                name = candidate
                break

    # 2. Primary trade (explicit mention only)
    primary_trade: Optional[str] = None
    for keyword, canonical_trade in _TRADE_SYNONYMS:
        if keyword.isascii():
            if re.search(rf"\b{re.escape(keyword)}\b", lower_text):
                primary_trade = canonical_trade
                break
        elif keyword in text:
            primary_trade = canonical_trade
            break

    # 3. Skills (explicitly mentioned phrases only; mask matched spans to avoid duplicate sub-phrases)
    skills: List[str] = []
    remaining_lower = lower_text
    remaining_raw = text
    for phrase, canonical_skill in _EXPLICIT_SKILL_PHRASES:
        if phrase.isascii():
            pat = rf"\b{re.escape(phrase)}\b"
            if re.search(pat, remaining_lower):
                remaining_lower = re.sub(pat, " ", remaining_lower)
                if canonical_skill not in skills and canonical_skill != primary_trade:
                    skills.append(canonical_skill)
        elif phrase in remaining_raw:
            remaining_raw = remaining_raw.replace(phrase, " ")
            if canonical_skill not in skills and canonical_skill != primary_trade:
                skills.append(canonical_skill)

    # 4. Experience years (EN + Devanagari HI/MR + Romanized saal/varsh)
    experience_years: Optional[int] = None
    number_alternation = "|".join(
        sorted((re.escape(k) for k in _NUMBER_WORDS), key=len, reverse=True)
    )
    exp_pattern = (
        rf"(?<!\w)(\d+|{number_alternation})\s*\+?\s*"
        r"(?:years?|yrs?|saal|sal|varsh|varshe|varshancha|varshacha|साल|वर्ष|वर्षे|वर्षांचा|वर्षाचा)(?!\w)"
    )
    exp_match = re.search(exp_pattern, lower_text, flags=re.IGNORECASE)
    if exp_match:
        parsed_exp = _parse_number_token(exp_match.group(1))
        if parsed_exp is not None and 0 <= parsed_exp <= 70:
            experience_years = parsed_exp

    # 5. Daily rate (INR)
    daily_rate_inr: Optional[int] = None
    rate_patterns = [
        r"(?:₹|rs\.?|inr|रुपये|रुपए)\s*(\d{2,5})\s*(?:per\s*day|/\s*day|a\s*day|daily|रोज|प्रतिदिन|दिवसाला)?",
        r"(?:daily\s*rate|per\s*day|rate|मजदूरी|दर|रोजंदारी)\s*(?:is|of|:)?\s*(?:₹|rs\.?|inr)?\s*(\d{2,5})",
        r"(\d{2,5})\s*(?:₹|rs\.?|rupees|रुपये|रुपए)?\s*(?:per\s*day|/\s*day|a\s*day|daily)",
    ]
    for pattern in rate_patterns:
        rate_match = re.search(pattern, lower_text, flags=re.IGNORECASE)
        if rate_match:
            parsed_rate = int(rate_match.group(1))
            if parsed_rate > 0:
                daily_rate_inr = parsed_rate
                break

    # 6. Location (known areas first, then explicit EN & Romanized HI/MR patterns)
    location: Optional[str] = None
    for loc_key, canonical_loc in _KNOWN_LOCALITIES:
        if loc_key.isascii():
            if re.search(rf"\b{re.escape(loc_key)}\b", lower_text):
                location = canonical_loc
                break
        elif loc_key in text:
            location = canonical_loc
            break

    if location is None:
        loc_patterns = [
            r"(?:\bin\b|\bnear\b|\bfrom\b|\bat\b)\s+([A-Z][a-zA-Z]{2,25}(?:\s+[A-Z][a-zA-Z]{2,25})?)",
            r"\b([A-Z][a-zA-Z]{2,25}(?:\s+[A-Z][a-zA-Z]{2,25})?)\s+(?:mein|me|madhye|madhe|la)\s+(?:rehta|rahta|rahto|rehti|rahte|kaam)",
        ]
        for pattern in loc_patterns:
            loc_match = re.search(pattern, ascii_text)
            if loc_match:
                candidate_loc = loc_match.group(1).strip(" .,!?")
                if candidate_loc.lower() not in _NON_NAME_WORDS:
                    location = candidate_loc
                    break

    # 7. Spoken languages
    spoken_languages = _extract_spoken_languages_from_text(text)

    draft = WorkerProfileDraft(
        name=name,
        primary_trade=primary_trade,
        skills=skills,
        experience_years=experience_years,
        location=location,
        daily_rate_inr=daily_rate_inr,
        bio=None,
        preferred_language=preferred_language if preferred_language in ("en", "hi", "mr") else "en",  # type: ignore[arg-type]
        spoken_languages=spoken_languages,
    )
    return _normalize_draft(draft, preferred_language)


def _invoke_gemini_model(
    model_name: str,
    system_prompt: str,
    parts: List[object],
) -> _GeminiVoiceOutput:
    from google import genai
    from google.genai import types

    client = genai.Client(
        api_key=settings.GEMINI_API_KEY.strip(),
        http_options=types.HttpOptions(timeout=15_000),
    )

    response = client.models.generate_content(
        model=model_name,
        contents=parts,
        config=types.GenerateContentConfig(
            system_instruction=system_prompt,
            response_mime_type="application/json",
            response_schema=_GeminiVoiceOutput,
            temperature=0.0,
        ),
    )

    if not response.text:
        raise ValueError("Gemini returned an empty response")
    return _GeminiVoiceOutput.model_validate_json(response.text)


def _extract_with_gemini(
    transcript: Optional[str],
    preferred_language: str,
    audio_bytes: Optional[bytes],
    mime_type: Optional[str],
) -> _GeminiVoiceOutput:
    """Call Gemini via google-genai SDK with strict schema-constrained JSON output."""
    from google.genai import types

    system_prompt = (
        "You extract structured worker profile drafts for USTAAD from a worker's spoken "
        "introduction or transcript (English, Hindi, Marathi, or Hinglish code-switching).\n"
        "STRICT RULES:\n"
        "1. Extract ONLY facts explicitly stated by the speaker.\n"
        "2. NEVER guess, infer, or invent missing fields. Leave unstated fields null or [].\n"
        "3. Do NOT infer skills, experience_years, location, or daily_rate_inr from the trade.\n"
        "4. Normalize primary_trade to a concise lowercase English trade name (e.g. electrician, "
        "plumber, painter, carpenter, mason, welder, ac technician). Put only explicitly mentioned "
        "specialties in skills (normalized concise English phrases).\n"
        "5. Extract spoken_languages only when the worker explicitly mentions languages they speak "
        "(e.g. ['Hindi', 'Marathi']).\n"
        "6. Write bio as a concise 1-sentence neutral professional summary based ONLY on stated facts "
        "(do not copy greetings verbatim); leave bio null if insufficient detail was stated.\n"
        "7. If audio is provided without a transcript, transcribe what was spoken into `transcript`."
    )

    parts: List[object] = []
    if audio_bytes:
        parts.append(
            types.Part.from_bytes(
                data=audio_bytes,
                mime_type=mime_type or "audio/webm",
            )
        )
    if transcript and transcript.strip():
        parts.append(
            f"Preferred UI language: {preferred_language}\nWorker transcript:\n{transcript.strip()}"
        )
    else:
        parts.append(
            f"Preferred UI language: {preferred_language}\n"
            "Transcribe the worker audio and extract only explicitly stated fields."
        )

    configured_model = settings.GEMINI_FAST_MODEL
    try:
        return _invoke_gemini_model(configured_model, system_prompt, parts)
    except Exception as exc:
        err_text = str(exc)
        if (
            configured_model != FALLBACK_GEMINI_MODEL
            and ("404" in err_text or "NOT_FOUND" in err_text)
        ):
            logger.warning(
                "Configured Gemini model '%s' returned NOT_FOUND; retrying with '%s'.",
                configured_model,
                FALLBACK_GEMINI_MODEL,
            )
            return _invoke_gemini_model(FALLBACK_GEMINI_MODEL, system_prompt, parts)
        raise


def extract_worker_draft(
    transcript: Optional[str] = None,
    preferred_language: str = "en",
    audio_bytes: Optional[bytes] = None,
    mime_type: Optional[str] = None,
) -> VoiceExtractResponse:
    """Extract an editable worker profile draft from transcript and/or audio bytes."""
    clean_transcript = _clean_optional_str(transcript)
    lang = preferred_language if preferred_language in ("en", "hi", "mr") else "en"
    api_key_configured = bool(settings.GEMINI_API_KEY.strip())
    gemini_failed = False

    if api_key_configured:
        try:
            gemini_output = _extract_with_gemini(
                transcript=clean_transcript,
                preferred_language=lang,
                audio_bytes=audio_bytes,
                mime_type=mime_type,
            )
            resolved_transcript = clean_transcript or _clean_optional_str(
                gemini_output.transcript
            )
            raw_draft = WorkerProfileDraft(
                name=gemini_output.name,
                primary_trade=gemini_output.primary_trade,
                skills=gemini_output.skills,
                experience_years=gemini_output.experience_years,
                location=gemini_output.location,
                daily_rate_inr=gemini_output.daily_rate_inr,
                bio=gemini_output.bio,
                preferred_language=lang,  # type: ignore[arg-type]
                spoken_languages=gemini_output.spoken_languages,
            )
            normalized = _normalize_draft(raw_draft, lang)
            grounded = _enforce_transcript_grounding(normalized, resolved_transcript)
            return VoiceExtractResponse(
                draft=grounded,
                missing_fields=compute_missing_fields(grounded),
                needs_review=True,
                fallback_used=False,
                transcript=resolved_transcript,
                notice=None,
            )
        except Exception as exc:
            gemini_failed = True
            logger.warning(
                "Gemini voice extraction failed (%s); using deterministic fallback.",
                type(exc).__name__,
            )

    if clean_transcript:
        fallback_draft = _fallback_extract_from_transcript(clean_transcript, lang)
        grounded_fallback = _enforce_transcript_grounding(fallback_draft, clean_transcript)
        notice = (
            "AI extraction was temporarily unavailable — draft extracted using deterministic keyword rules. "
            "Please review and complete any missing fields."
            if gemini_failed
            else "AI key is not configured — draft extracted using deterministic keyword rules. "
            "Please review and complete any missing fields."
        )
        return VoiceExtractResponse(
            draft=grounded_fallback,
            missing_fields=compute_missing_fields(grounded_fallback),
            needs_review=True,
            fallback_used=True,
            transcript=clean_transcript,
            notice=notice,
        )

    empty_draft = WorkerProfileDraft(preferred_language=lang)  # type: ignore[arg-type]
    return VoiceExtractResponse(
        draft=empty_draft,
        missing_fields=CORE_REVIEW_FIELDS.copy(),
        needs_review=True,
        fallback_used=True,
        transcript=None,
        notice=(
            "Voice AI is unavailable to transcribe audio automatically. "
            "Please type a short summary or fill in your profile details below."
        ),
    )


def extract_worker_draft_from_transcript(
    transcript: str,
    preferred_language: str = "en",
    audio_bytes: Optional[bytes] = None,
    mime_type: Optional[str] = None,
) -> VoiceExtractResponse:
    """Backward-compatible wrapper matching Phase 0 service signature."""
    return extract_worker_draft(
        transcript=transcript,
        preferred_language=preferred_language,
        audio_bytes=audio_bytes,
        mime_type=mime_type,
    )
