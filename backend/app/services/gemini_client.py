from functools import lru_cache

from google import genai
from google.genai import types

FALLBACK_GEMINI_MODEL = "gemini-3.5-flash-lite"


@lru_cache(maxsize=8)
def get_gemini_client(api_key: str, timeout_ms: int = 15_000) -> genai.Client:
    """Return a cached google-genai Client reusing underlying HTTP connection pools."""
    return genai.Client(
        api_key=api_key,
        http_options=types.HttpOptions(timeout=timeout_ms),
    )
