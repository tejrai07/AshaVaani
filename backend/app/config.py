"""Application settings loaded from environment variables with zero-key defaults."""

from functools import lru_cache
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )

    app_name: str = "ASHA-Vaani API"
    database_url: str = "sqlite+aiosqlite:///./asha_vaani.db"
    jwt_secret: str = "asha-vaani-local-dev-secret-change-me"
    jwt_algorithm: str = "HS256"
    jwt_expire_minutes: int = 60 * 24 * 7

    # Optional cloud AI keys — app boots and runs all core flows without them
    sarvam_api_key: str | None = None
    sarvam_model: str = "saaras:v4"
    gemini_api_key: str | None = None
    gemini_model: str = "gemini-2.5-flash"

    cors_origins: str = "*"

    @property
    def async_database_url(self) -> str:
        """Normalize postgres:// or postgresql:// URLs to use asyncpg driver."""
        url = self.database_url.strip()
        if url.startswith("postgres://"):
            return "postgresql+asyncpg://" + url[len("postgres://"):]
        if url.startswith("postgresql://") and "+asyncpg" not in url:
            return "postgresql+asyncpg://" + url[len("postgresql://"):]
        if url.startswith("sqlite:///") and "+aiosqlite" not in url:
            return "sqlite+aiosqlite:///" + url[len("sqlite:///"):]
        return url

    @property
    def cors_origin_list(self) -> list[str]:
        if self.cors_origins.strip() == "*":
            return ["*"]
        return [o.strip() for o in self.cors_origins.split(",") if o.strip()]


@lru_cache
def get_settings() -> Settings:
    return Settings()


settings = get_settings()
