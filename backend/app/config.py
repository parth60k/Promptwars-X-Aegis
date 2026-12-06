from pathlib import Path
from typing import List

from pydantic import field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict

BASE_DIR = Path(__file__).resolve().parent.parent


class Settings(BaseSettings):
    """Application configuration loaded from environment variables."""

    model_config = SettingsConfigDict(
        env_file=str(BASE_DIR / ".env"),
        env_file_encoding="utf-8",
        extra="ignore",
    )

    GEMINI_API_KEY: str = ""
    GEMINI_FAST_MODEL: str = "gemini-3.5-flash-lite"
    GEMINI_REASONING_MODEL: str = "gemini-3.5-flash-lite"
    DATABASE_URL: str = "sqlite:///./ustaad.db"
    UPLOAD_DIR: str = "./uploads"
    FRONTEND_ORIGIN: str = "http://localhost:5173"
    ADDITIONAL_CORS_ORIGINS: str = ""
    MAX_UPLOAD_MB: int = 8
    VERIFICATION_TOKEN_TTL_HOURS: int = 48

    # Configurable Phase 5 deterministic matching weights (must sum to > 0; normalized in matching service)
    MATCH_WEIGHT_TRADE_SKILL: float = 0.35
    MATCH_WEIGHT_EVIDENCE: float = 0.25
    MATCH_WEIGHT_LOCATION: float = 0.20
    MATCH_WEIGHT_CONFIRMED: float = 0.15
    MATCH_WEIGHT_EXPERIENCE: float = 0.05

    @field_validator("GEMINI_FAST_MODEL", "GEMINI_REASONING_MODEL", mode="before")
    @classmethod
    def default_model_if_blank(cls, value: object) -> str:
        if value is None or str(value).strip() == "":
            return "gemini-3.5-flash-lite"
        return str(value).strip()

    @field_validator("DATABASE_URL", mode="before")
    @classmethod
    def default_db_if_blank(cls, value: object) -> str:
        if value is None or str(value).strip() == "":
            return "sqlite:///./ustaad.db"
        return str(value).strip()

    @field_validator("UPLOAD_DIR", mode="before")
    @classmethod
    def default_upload_dir_if_blank(cls, value: object) -> str:
        if value is None or str(value).strip() == "":
            return "./uploads"
        return str(value).strip()

    @field_validator("FRONTEND_ORIGIN", mode="before")
    @classmethod
    def default_origin_if_blank(cls, value: object) -> str:
        if value is None or str(value).strip() == "":
            return "http://localhost:5173"
        return str(value).strip().rstrip("/")

    @property
    def upload_path(self) -> Path:
        path = Path(self.UPLOAD_DIR)
        if not path.is_absolute():
            return (BASE_DIR / path).resolve()
        return path

    @property
    def cors_origins(self) -> List[str]:
        origins: List[str] = [self.FRONTEND_ORIGIN]
        if "localhost:5173" in self.FRONTEND_ORIGIN:
            alt = self.FRONTEND_ORIGIN.replace("localhost:5173", "127.0.0.1:5173")
            if alt not in origins:
                origins.append(alt)
        if self.ADDITIONAL_CORS_ORIGINS.strip():
            for raw in self.ADDITIONAL_CORS_ORIGINS.split(","):
                cleaned = raw.strip().rstrip("/")
                if cleaned and cleaned != "*" and cleaned not in origins:
                    origins.append(cleaned)
        return origins


settings = Settings()
