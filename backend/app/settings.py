from __future__ import annotations

from functools import lru_cache
from pathlib import Path
from typing import Optional

from pydantic_settings import BaseSettings, SettingsConfigDict

ROOT_DIR = Path(__file__).resolve().parents[2]
DATA_DIR = ROOT_DIR / "data"
REGISTRY_FILE = DATA_DIR / "registry.json"


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=ROOT_DIR / ".env", 
        env_file_encoding="utf-8",
        extra="ignore",
    )

    app_name: str = "Agent Chat"
    openai_api_key: Optional[str] = None
    openai_api_base: Optional[str] = None
    openai_model: str = "gpt-4.1-mini"
    cors_origins: str = "http://localhost:5173,http://127.0.0.1:5173"
    skill_index_urls: str = ""
    registry_file: str = str(REGISTRY_FILE)
    enable_registry: bool = True

    def has_openai_api_key(self) -> bool:
        if not self.openai_api_key:
            return False
        return self.openai_api_key.strip() not in {"sk-your-key", "your-api-key"}

    def get_cors_origins(self) -> list[str]:
        """Parse cors_origins string into a list"""
        if isinstance(self.cors_origins, str):
            return [origin.strip() for origin in self.cors_origins.split(",") if origin.strip()]
        return self.cors_origins if isinstance(self.cors_origins, list) else []

    def get_skill_index_urls(self) -> list[str]:
        if not self.skill_index_urls:
            return []
        return [url.strip() for url in self.skill_index_urls.split(",") if url.strip()]

    def get_registry_file(self) -> Path:
        return Path(self.registry_file)


@lru_cache
def get_settings() -> Settings:
    return Settings()
