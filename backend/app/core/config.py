import json
import logging
import secrets
from functools import lru_cache
from typing import Annotated, Any

from pydantic import field_validator
from pydantic_settings import BaseSettings, NoDecode, SettingsConfigDict

logger = logging.getLogger(__name__)


class Settings(BaseSettings):
    """Application settings loaded from environment variables."""

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )

    PROJECT_NAME: str = "PowerCut Invoice"
    API_V1_PREFIX: str = "/api/v1"
    ENVIRONMENT: str = "development"

    DATABASE_URL: str = "postgresql+psycopg://postgres:postgres@localhost:5432/powercut_invoice"

    JWT_SECRET_KEY: str = ""
    JWT_ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 60
    REFRESH_TOKEN_EXPIRE_DAYS: int = 7

    CORS_ORIGINS: Annotated[list[str], NoDecode] = [
        "http://localhost:3000",
        "http://127.0.0.1:3000",
    ]

    SMS_PROVIDER: str = "simulated"
    ZRA_PROVIDER: str = "simulated"
    ZRA_SIMULATOR_AVAILABLE: bool = False

    USSD_SESSION_TIMEOUT_SECONDS: int = 300
    ENABLE_BACKGROUND_WORKER: bool = True
    SYNC_WORKER_INTERVAL_SECONDS: int = 15

    @field_validator("CORS_ORIGINS", mode="before")
    @classmethod
    def parse_cors_origins(cls, value: Any) -> list[str]:
        if isinstance(value, str):
            stripped = value.strip()
            if stripped.startswith("["):
                try:
                    parsed = json.loads(stripped)
                    if isinstance(parsed, list):
                        return [str(item).strip() for item in parsed if str(item).strip()]
                except json.JSONDecodeError:
                    pass
            return [item.strip() for item in stripped.split(",") if item.strip()]
        if isinstance(value, list):
            return value
        return ["http://localhost:3000", "http://127.0.0.1:3000"]

    @field_validator("JWT_SECRET_KEY", mode="after")
    @classmethod
    def ensure_jwt_secret(cls, value: str) -> str:
        if value and value.strip():
            return value.strip()
        logger.warning(
            "JWT_SECRET_KEY not configured in environment; generated an ephemeral key for this process."
        )
        return secrets.token_urlsafe(32)


@lru_cache
def get_settings() -> Settings:
    return Settings()
