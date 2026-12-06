import logging
import re
from typing import Dict, List, Optional, Tuple

from google.genai import types
from pydantic import BaseModel, Field

from app.config import settings
from app.schemas import ParsedRequirement, UrgencyLevel
from app.services.gemini_client import FALLBACK_GEMINI_MODEL, get_gemini_client

logger = logging.getLogger(__name__)

_DEVANAGARI_DIGITS = str.maketrans("०१२३४५६७८९", "0123456789")

_CONTROL_CHARS_RE = re.compile(r"[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]+")

CANONICAL_TRADE_SYNONYMS: Dict[str, str] = {
    "electrician": "electrician",
    "electrical": "electrician",
    "wireman": "electrician",
    "plumber": "plumber",
    "plumbing": "plumber",
    "painter": "painter",
    "painting": "painter",
    "carpenter": "carpenter",
    "carpentry": "carpenter",
    "woodworker": "carpenter",
    "mason": "mason",
    "masonry": "mason",
    "welder": "welder",
    "welding": "welder",
    "ac technician": "ac technician",
    "ac repair": "ac technician",
    "solar technician": "solar technician",
    "appliance technician": "appliance technician",
}

_KNOWN_LOCALITIES: List[Tuple[str, str]] = [
    ("viman nagar", "Viman Nagar"),
    ("shivajinagar", "Shivajinagar"),
    ("pradhikaran", "Pradhikaran"),
    ("chinchwad", "Chinchwad"),
    ("hinjewadi", "Hinjewadi"),
    ("balewadi", "Balewadi"),
    ("thergaon", "Thergaon"),
    ("punawale", "Punawale"),
    ("hadapsar", "Hadapsar"),
    ("kothrud", "Kothrud"),
    ("bhosari", "Bhosari"),
    ("chikhali", "Chikhali"),
    ("kharadi", "Kharadi"),
    ("akurdi", "Akurdi"),
    ("pimpri", "Pimpri"),
    ("nigdi", "Nigdi"),
    ("wakad", "Wakad"),
    ("ravet", "Ravet"),
    ("aundh", "Aundh"),
    ("baner", "Baner"),
    ("pcmc", "PCMC"),
    ("pune", "Pune"),
    ("nashik", "Nashik"),
    ("mumbai", "Mumbai"),
    ("thane", "Thane"),
    ("nagpur", "Nagpur"),
    ("आकुर्डी", "Akurdi"),
    ("निगडी", "Nigdi"),
    ("वाकड", "Wakad"),
    ("रावेत", "Ravet"),
    ("पिंपरी", "Pimpri"),
    ("चिंचवड", "Chinchwad"),
    ("भोसरी", "Bhosari"),
    ("पुणे", "Pune"),
    ("नाशिक", "Nashik"),
    ("मुंबई", "Mumbai"),
]

# Order matters slightly when symptoms appear together; highest score wins overall.
_TRADE_KEYWORD_RULES: List[Tuple[str, List[str]]] = [
    (
        "plumber",
        [
            "plumber",
            "plumbing",
            "pipe",
            "pipes",
            "leak",
            "leaking",
            "leakage",
            "tap",
            "faucet",
            "sink",
            "drain",
            "drainage",
            "clogged",
            "blocked drain",
            "toilet",
            "flush",
            "bathroom",
            "shower",
            "mixer",
            "angle valve",
            "concealed",
            "cpvc",
            "upvc",
            "water tank",
            "water supply",
            "नल",
            "पाइप",
            "लीकेज",
            "गळती",
            "बाथरूम",
        ],
    ),
    (
        "electrician",
        [
            "electrician",
            "electric",
            "electrical",
            "wiring",
            "rewiring",
            "wire",
            "switchboard",
            "switch",
            "socket",
            "plug",
            "mcb",
            "rccb",
            "fuse",
            "breaker",
            "trip",
            "tripping",
            "spark",
            "sparking",
            "short circuit",
            "inverter",
            "ups",
            "ceiling fan",
            "fan",
            "led",
            "light",
            "earthing",
            "voltage",
            "power",
            "बिजली",
            "वायरिंग",
            "स्विच",
            "इन्व्हर्टर",
            "इलेक्ट्रीशियन",
        ],
    ),
    (
        "painter",
        [
            "painter",
            "painting",
            "paint",
            "repaint",
            "repainting",
            "putty",
            "primer",
            "emulsion",
            "whitewash",
            "wall damp",
            "dampness",
            "waterproof",
            "waterproofing",
            "peeling",
            "coating",
            "पेंट",
            "पेंटर",
            "रंगकाम",
            "पुट्टी",
        ],
    ),
    (
        "carpenter",
        [
            "carpenter",
            "carpentry",
            "wood",
            "wooden",
            "door",
            "hinge",
            "hinges",
            "latch",
            "mortise",
            "door lock",
            "lock jammed",
            "wardrobe",
            "cupboard",
            "cabinet",
            "kitchen cabinet",
            "modular kitchen",
            "drawer",
            "plywood",
            "laminate",
            "furniture",
            "तेक",
            "सुतार",
            "फर्निचर",
            "दरवाजा",
        ],
    ),
    (
        "mason",
        [
            "mason",
            "masonry",
            "tile",
            "tiles",
            "tiling",
            "grout",
            "plaster",
            "plastering",
            "brick",
            "cement",
            "concrete",
            "flooring",
            "wall crack",
            "मिस्त्री",
            "गवंडी",
            "टाईल",
        ],
    ),
    (
        "welder",
        [
            "welder",
            "welding",
            "weld",
            "iron gate",
            "metal gate",
            "grill",
            "window grill",
            "railing",
            "fabrication",
            "shutter",
            "वेल्डिंग",
            "ग्रिल",
        ],
    ),
    (
        "ac technician",
        [
            "ac ",
            "air conditioner",
            "split ac",
            "window ac",
            "ac gas",
            "compressor",
            "cooling coil",
            "hvac",
        ],
    ),
    (
        "solar technician",
        [
            "solar turbine",
            "wind turbine",
            "solar panel",
            "rooftop turbine",
            "solar thermal",
        ],
    ),
    (
        "appliance technician",
        [
            "washing machine",
            "refrigerator",
            "fridge",
            "microwave",
            "ro purifier",
            "water purifier",
        ],
    ),
]

_SKILL_PHRASE_RULES: List[Tuple[str, List[str], str]] = [
    ("pipe repair", ["pipe", "leak", "leakage", "leaking", "concealed", "cpvc", "upvc", "पाइप", "लीकेज", "गळती"], "plumber"),
    ("bathroom fitting", ["bathroom", "shower", "toilet", "flush", "बाथरूम"], "plumber"),
    ("tap replacement", ["tap", "faucet", "mixer", "valve", "sink", "drain", "drainage", "नल"], "plumber"),
    ("switchboard repair", ["switchboard", "switch", "socket", "plug", "spark", "sparking", "short circuit"], "electrician"),
    ("mcb panel wiring", ["mcb", "rccb", "fuse", "breaker", "trip", "tripping", "distribution board"], "electrician"),
    ("inverter installation", ["inverter", "ups", "backup", "इन्व्हर्टर"], "electrician"),
    ("house rewiring", ["wiring", "rewiring", "wire", "earthing", "short circuit", "वायरिंग"], "electrician"),
    ("ceiling fan installation", ["ceiling fan", "fan"], "electrician"),
    ("led lighting", ["led", "light", "lighting"], "electrician"),
    ("interior wall painting", ["interior", "wall paint", "painting", "paint", "repaint", "emulsion", "रंगकाम", "पेंट"], "painter"),
    ("putty and primer", ["putty", "primer", "peeling", "पुट्टी"], "painter"),
    ("waterproof coating", ["waterproof", "waterproofing", "damp", "dampness", "balcony"], "painter"),
    ("door fitting", ["door", "hinge", "hinges", "lock", "latch", "mortise", "दरवाजा"], "carpenter"),
    ("wardrobe carpentry", ["wardrobe", "cupboard", "sliding", "laminate", "drawer"], "carpenter"),
    ("modular kitchen repair", ["modular kitchen", "kitchen cabinet", "cabinet"], "carpenter"),
    ("tile fitting", ["tile", "tiles", "tiling", "grout", "flooring"], "mason"),
    ("plaster repair", ["plaster", "crack", "cement", "brick"], "mason"),
    ("gate and grill welding", ["weld", "welding", "gate", "grill", "railing"], "welder"),
    ("ac compressor & gas service", ["compressor", "ac gas", "split ac", "air conditioner", "cooling coil"], "ac technician"),
    ("solar turbine maintenance", ["solar turbine", "wind turbine", "rooftop turbine", "solar panel"], "solar technician"),
    ("appliance repair", ["washing machine", "refrigerator", "fridge", "microwave", "ro purifier"], "appliance technician"),
]

_CATEGORY_BY_TRADE: Dict[str, str] = {
    "plumber": "Plumbing & leak repair",
    "electrician": "Electrical fault & wiring work",
    "painter": "Wall painting & damp-proofing",
    "carpenter": "Carpentry & door/furniture repair",
    "mason": "Masonry, tiling & plaster work",
    "welder": "Metal fabrication & welding",
    "ac technician": "AC cooling & compressor service",
    "solar technician": "Solar/turbine equipment service",
    "appliance technician": "Home appliance repair",
}

_EMERGENCY_CUES = (
    "emergency",
    "burst",
    "flooding",
    "gushing",
    "sparking",
    "short circuit",
    "fire hazard",
    "electric shock",
    "shock",
    "no power",
    "immediately",
    "right now",
    "asap",
    "तुरंत",
    "तातडीने",
    "तात्काळ",
    "आत्ताच",
)

_URGENT_CUES = (
    "urgent",
    "urgently",
    "badly",
    "today",
    "same day",
    "quick",
    "quickly",
    "soon",
    "जल्दी",
    "आजच",
    "लवकर",
)

_NORMAL_CUES = (
    "no rush",
    "whenever free",
    "this week",
    "next week",
    "normal",
    "flexible",
)

_BUDGET_CUE_RE = re.compile(
    r"(₹|rs\.?|inr|rupees|budget|under|within|max|around\s+₹?\s*\d|/day|per\s+day|\d{3,6}\s*[-–to]+\s*\d{3,6})",
    re.IGNORECASE,
)

_LOCATION_PREPOSITION_RE = re.compile(
    r"\b(?:near|in|at|around|from)\s+([A-Z][a-zA-Z]{2,24}(?:\s+[A-Z][a-zA-Z]{2,24})?)",
)

_STOP_LOCATION_WORDS = {
    "Monday",
    "Tuesday",
    "Wednesday",
    "Thursday",
    "Friday",
    "Saturday",
    "Sunday",
    "Today",
    "Tomorrow",
    "Urgent",
    "Emergency",
    "Home",
    "Flat",
    "House",
    "Kitchen",
    "Bathroom",
    "Bedroom",
    "Shop",
    "Office",
    "Please",
    "Help",
    "India",
}


class _GeminiParsedQuery(BaseModel):
    """Structured Gemini response schema for problem-first customer query parsing."""

    trade: Optional[str] = Field(default=None, max_length=80)
    required_skills: List[str] = Field(default_factory=list)
    problem_category: Optional[str] = Field(default=None, max_length=120)
    problem_summary: Optional[str] = Field(default=None, max_length=500)
    location: Optional[str] = Field(default=None, max_length=120)
    urgency: Optional[UrgencyLevel] = None
    budget_min_inr: Optional[int] = Field(default=None, ge=0, le=1000000)
    budget_inr: Optional[int] = Field(default=None, ge=0, le=1000000)
    missing_fields: List[str] = Field(default_factory=list)


def sanitize_customer_query(query: str) -> str:
    """Validate and normalize untrusted customer text without persisting it."""
    if not isinstance(query, str):
        raise ValueError("Problem description must be text.")
    cleaned = _CONTROL_CHARS_RE.sub(" ", query)
    cleaned = re.sub(r"\s+", " ", cleaned).strip()
    if not cleaned:
        raise ValueError("Please describe the problem or work you need help with.")
    if len(cleaned) > 1000:
        cleaned = cleaned[:1000].strip()
    return cleaned


def normalize_trade(trade: Optional[str]) -> Optional[str]:
    """Normalize trade names to canonical lowercase identifiers."""
    if not trade:
        return None
    cleaned = re.sub(r"\s+", " ", trade).strip().lower()
    if not cleaned:
        return None
    return CANONICAL_TRADE_SYNONYMS.get(cleaned, cleaned)


def _clean_skills(raw_skills: List[str]) -> List[str]:
    result: List[str] = []
    seen = set()
    for raw in raw_skills:
        item = re.sub(r"\s+", " ", str(raw or "")).strip().lower()
        if not item or len(item) < 2 or item in seen:
            continue
        seen.add(item)
        result.append(item[:64])
        if len(result) >= 8:
            break
    return result


def _extract_location_from_text(clean_query: str) -> Optional[str]:
    lowered = clean_query.lower()
    for token, canonical in _KNOWN_LOCALITIES:
        if token.isascii():
            if re.search(rf"\b{re.escape(token)}\b", lowered):
                return canonical
        elif token in clean_query:
            return canonical

    match = _LOCATION_PREPOSITION_RE.search(clean_query)
    if match:
        candidate = match.group(1).strip()
        words = candidate.split()
        if words and all(w not in _STOP_LOCATION_WORDS for w in words):
            return candidate
    return None


def _extract_urgency_from_text(clean_query: str) -> Optional[UrgencyLevel]:
    lowered = clean_query.lower()
    if any(cue in lowered or cue in clean_query for cue in _EMERGENCY_CUES):
        return "emergency"
    if any(cue in lowered or cue in clean_query for cue in _URGENT_CUES):
        return "urgent"
    if any(cue in lowered for cue in _NORMAL_CUES):
        return "normal"
    return None


def _extract_budget_from_text(clean_query: str) -> Tuple[Optional[int], Optional[int]]:
    normalized = clean_query.translate(_DEVANAGARI_DIGITS)
    if not _BUDGET_CUE_RE.search(normalized):
        return None, None

    range_match = re.search(
        r"(?:₹|rs\.?|inr|budget(?:\s+is|\s+of)?|around|between)?\s*(\d{3,6})\s*(?:-|–|to)\s*(?:₹|rs\.?|inr)?\s*(\d{3,6})",
        normalized,
        flags=re.IGNORECASE,
    )
    if range_match:
        low = int(range_match.group(1))
        high = int(range_match.group(2))
        if low > high:
            low, high = high, low
        return low, high

    single_match = re.search(
        r"(?:₹|rs\.?|inr|budget(?:\s+is|\s+of)?|under|within|max(?:\s+budget)?|upto|up\s+to)\s*[:\-]?\s*(?:₹|rs\.?|inr)?\s*(\d{3,6})",
        normalized,
        flags=re.IGNORECASE,
    )
    if single_match:
        return None, int(single_match.group(1))

    per_day_match = re.search(r"(\d{3,6})\s*(?:/|per)\s*day", normalized, flags=re.IGNORECASE)
    if per_day_match:
        return None, int(per_day_match.group(1))

    return None, None


def _compute_missing_fields(
    trade: Optional[str],
    location: Optional[str],
    problem_summary: Optional[str],
    clean_query: str,
) -> List[str]:
    missing: List[str] = []
    if not trade:
        missing.append("trade")
    if not location:
        missing.append("location")
    meaningful_tokens = re.findall(r"[A-Za-z\u0900-\u097F]{2,}", clean_query)
    if not problem_summary or len(meaningful_tokens) < 3:
        missing.append("problem_details")
    return missing


def _location_is_grounded(candidate: Optional[str], clean_query: str) -> Optional[str]:
    """Ensure AI-returned location is genuinely mentioned in the customer query."""
    if not candidate:
        return None
    cleaned = re.sub(r"\s+", " ", candidate).strip(" ,.")
    if not cleaned:
        return None

    lowered_query = clean_query.lower()
    lowered_candidate = cleaned.lower()

    # Exact substring or token match inside query
    if lowered_candidate in lowered_query:
        return cleaned

    # Check Devanagari -> English locality equivalents
    for token, canonical in _KNOWN_LOCALITIES:
        if canonical.lower() == lowered_candidate and (
            token in lowered_query or token in clean_query
        ):
            return canonical

    # Reject hallucinated localities not anchored in customer text
    return _extract_location_from_text(clean_query)


def _enforce_query_grounding(
    raw: _GeminiParsedQuery,
    clean_query: str,
    fallback_used: bool,
    notice: Optional[str],
) -> ParsedRequirement:
    """Validate AI output and guarantee unmentioned location/budget/urgency are never invented."""
    trade = normalize_trade(raw.trade)
    skills = _clean_skills(raw.required_skills)
    location = _location_is_grounded(raw.location, clean_query)

    # Guard urgency: only keep if query contains an explicit urgency/timing cue
    grounded_urgency_cue = _extract_urgency_from_text(clean_query)
    urgency: Optional[UrgencyLevel] = None
    if grounded_urgency_cue is not None:
        urgency = raw.urgency if raw.urgency in ("normal", "urgent", "emergency") else grounded_urgency_cue

    # Guard budget: only keep if query explicitly mentions currency/budget numbers
    fallback_min, fallback_max = _extract_budget_from_text(clean_query)
    budget_min_inr: Optional[int] = None
    budget_inr: Optional[int] = None
    if _BUDGET_CUE_RE.search(clean_query.translate(_DEVANAGARI_DIGITS)) and (
        fallback_max is not None or raw.budget_inr is not None or raw.budget_min_inr is not None
    ):
        budget_min_inr = raw.budget_min_inr if raw.budget_min_inr is not None else fallback_min
        budget_inr = raw.budget_inr if raw.budget_inr is not None else fallback_max
        if budget_min_inr is not None and budget_inr is not None and budget_min_inr > budget_inr:
            budget_min_inr, budget_inr = budget_inr, budget_min_inr

    problem_category = re.sub(r"\s+", " ", raw.problem_category or "").strip()[:120] or (
        _CATEGORY_BY_TRADE.get(trade, None) if trade else None
    )
    problem_summary = re.sub(r"\s+", " ", raw.problem_summary or "").strip()[:500] or clean_query[:500]

    missing_fields = _compute_missing_fields(trade, location, problem_summary, clean_query)

    return ParsedRequirement(
        original_query=clean_query,
        trade=trade,
        required_skills=skills,
        problem_category=problem_category,
        problem_summary=problem_summary,
        location=location,
        urgency=urgency,
        budget_min_inr=budget_min_inr,
        budget_inr=budget_inr,
        missing_fields=missing_fields,
        fallback_used=fallback_used,
        notice=notice,
    )


def _call_gemini_parse(clean_query: str) -> _GeminiParsedQuery:
    """Invoke Gemini with strict JSON schema output for problem-first requirement parsing."""
    client = get_gemini_client(settings.GEMINI_API_KEY.strip(), timeout_ms=12_000)

    prompt = (
        "You help extract structured repair/work requirements for a local tradespeople matching platform (USTAAD).\n"
        "Convert the customer's natural-language problem description into clean structured JSON.\n\n"
        "Strict rules:\n"
        "1. Preserve factual meaning only; do NOT invent a location, budget, or urgency if the customer did not mention one.\n"
        "2. If no locality/city is explicitly stated, return location = null.\n"
        "3. If no currency amount or budget is explicitly stated, return budget_min_inr = null and budget_inr = null.\n"
        "4. If no urgency or timing cue is explicitly stated, return urgency = null. Only use 'normal', 'urgent', or 'emergency'.\n"
        "5. Never infer personal data (phone numbers, names, addresses).\n"
        "6. Normalize common primary trades to lowercase when clearly implied: electrician, plumber, painter, carpenter, mason, welder, ac technician, solar technician, appliance technician. Leave null if unclear.\n"
        "7. required_skills should list 1 to 5 concise lowercase task skills relevant to the problem.\n"
        "8. problem_summary should be a clear, neutral 1-sentence description of the required work (not claiming completion).\n"
        "9. missing_fields should list any of ['trade', 'location', 'problem_details'] that were omitted or unclear.\n\n"
        f"Customer request: {clean_query}"
    )

    gen_config = types.GenerateContentConfig(
        temperature=0.0,
        response_mime_type="application/json",
        response_schema=_GeminiParsedQuery,
    )

    configured_model = settings.GEMINI_REASONING_MODEL
    try:
        response = client.models.generate_content(
            model=configured_model,
            contents=prompt,
            config=gen_config,
        )
    except Exception as exc:
        err_text = str(exc)
        if configured_model != FALLBACK_GEMINI_MODEL and (
            "404" in err_text or "NOT_FOUND" in err_text
        ):
            logger.warning(
                "Configured Gemini parse model '%s' returned NOT_FOUND; retrying with '%s'.",
                configured_model,
                FALLBACK_GEMINI_MODEL,
            )
            response = client.models.generate_content(
                model=FALLBACK_GEMINI_MODEL,
                contents=prompt,
                config=gen_config,
            )
        else:
            raise

    if not getattr(response, "text", None):
        raise ValueError("Gemini returned empty parsing output.")

    return _GeminiParsedQuery.model_validate_json(response.text)


def _fallback_parse_query(clean_query: str, notice: Optional[str] = None) -> ParsedRequirement:
    """Deterministic keyword-based parser when Gemini is unconfigured or unavailable."""
    lowered = f" {clean_query.lower()} "

    # Score trades deterministically by keyword matches
    trade_scores: Dict[str, int] = {}
    for trade_name, keywords in _TRADE_KEYWORD_RULES:
        hits = 0
        for kw in keywords:
            if kw.isascii():
                if kw.endswith(" "):
                    if kw.strip() in lowered:
                        hits += 1
                elif re.search(rf"\b{re.escape(kw)}\b", lowered):
                    hits += 1
            elif kw in clean_query:
                hits += 1
        if hits > 0:
            trade_scores[trade_name] = hits

    selected_trade: Optional[str] = None
    if trade_scores:
        # Tie-break deterministically by rule order
        best_hits = max(trade_scores.values())
        for trade_name, _ in _TRADE_KEYWORD_RULES:
            if trade_scores.get(trade_name) == best_hits:
                selected_trade = trade_name
                break

    # Extract skills grounded in query keywords
    matched_skills: List[str] = []
    for skill_label, cues, skill_trade in _SKILL_PHRASE_RULES:
        if selected_trade and skill_trade != selected_trade:
            continue
        if any(
            (re.search(rf"\b{re.escape(cue)}\b", lowered) if cue.isascii() else cue in clean_query)
            for cue in cues
        ):
            matched_skills.append(skill_label)

    # Extract location, urgency, and optional explicit budget
    location = _extract_location_from_text(clean_query)
    urgency = _extract_urgency_from_text(clean_query)
    budget_min_inr, budget_inr = _extract_budget_from_text(clean_query)

    category = _CATEGORY_BY_TRADE.get(selected_trade, None) if selected_trade else None
    if urgency == "emergency" and category:
        category = f"Emergency {category[0].lower()}{category[1:]}"

    summary = clean_query[:500]
    missing_fields = _compute_missing_fields(selected_trade, location, summary, clean_query)

    return ParsedRequirement(
        original_query=clean_query,
        trade=selected_trade,
        required_skills=_clean_skills(matched_skills),
        problem_category=category,
        problem_summary=summary,
        location=location,
        urgency=urgency,
        budget_min_inr=budget_min_inr,
        budget_inr=budget_inr,
        missing_fields=missing_fields,
        fallback_used=True,
        notice=notice,
    )


def parse_customer_query(query: str) -> ParsedRequirement:
    """Parse a natural-language customer request into an editable structured requirement."""
    clean_query = sanitize_customer_query(query)

    if not settings.GEMINI_API_KEY.strip():
        return _fallback_parse_query(
            clean_query,
            notice=(
                "Parsed with local rule-based fallback (AI key not configured). "
                "Please review and edit any detail before searching."
            ),
        )

    try:
        gemini_result = _call_gemini_parse(clean_query)
        return _enforce_query_grounding(
            gemini_result,
            clean_query=clean_query,
            fallback_used=False,
            notice="AI-assisted interpretation — review and edit any field before searching.",
        )
    except Exception as exc:
        logger.warning("Gemini customer query parse failed; using deterministic fallback: %s", exc)
        return _fallback_parse_query(
            clean_query,
            notice=(
                "AI parser was temporarily unavailable, so local keyword parsing was used. "
                "Please review and edit the details below before searching."
            ),
        )
