"""Runtime configuration sourced from environment variables.

Secrets are only ever read to decide whether a real provider can be invoked.
They are never logged, returned, or persisted.
"""

from __future__ import annotations

import os
from dataclasses import dataclass, field

DEFAULT_ORIGINS = (
    "http://localhost:3000",
    "http://127.0.0.1:3000",
    "http://localhost:3001",
    "http://127.0.0.1:3001",
    "https://task-analyzer-ai.vercel.app",
)


def _parse_bool(value: str | None) -> bool:
    return (value or "").strip().lower() in {"1", "true", "yes", "on"}


@dataclass(frozen=True)
class Settings:
    request_timeout_seconds: float = 15.0
    allowed_origins: tuple[str, ...] = field(default=DEFAULT_ORIGINS)
    # Optional server-side credentials for real providers.
    llm_provider: str | None = None
    llm_api_key: str | None = None
    # When enabled, a failing real provider degrades to the deterministic mock.
    allow_fallback: bool = False


def load_settings() -> Settings:
    origins_raw = os.getenv("ALLOWED_ORIGINS")
    origins = (
        tuple(origin.strip() for origin in origins_raw.split(",") if origin.strip())
        if origins_raw
        else DEFAULT_ORIGINS
    )
    return Settings(
        request_timeout_seconds=float(os.getenv("LLM_TIMEOUT_SECONDS", "15")),
        allowed_origins=origins,
        llm_provider=os.getenv("LLM_PROVIDER"),
        llm_api_key=os.getenv("LLM_API_KEY"),
        allow_fallback=_parse_bool(os.getenv("LLM_FALLBACK")),
    )


settings = load_settings()
