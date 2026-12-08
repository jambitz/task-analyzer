"""Shared Pydantic v2 contract for the Analyze API."""

from __future__ import annotations

from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, field_validator

Provider = Literal["mock", "openrouter", "gemini"]
Confidence = Literal["low", "medium", "high"]

MIN_TASK_LENGTH = 10
MAX_TASK_LENGTH = 5_000


class AnalyzeRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    task_text: str = Field(..., min_length=MIN_TASK_LENGTH, max_length=MAX_TASK_LENGTH)
    provider: Provider = "mock"
    api_key: str | None = None

    @field_validator("task_text", mode="before")
    @classmethod
    def _strip_task_text(cls, value: object) -> object:
        return value.strip() if isinstance(value, str) else value


class AnalysisContent(BaseModel):
    """Provider-level output: the five required review fields."""

    model_config = ConfigDict(extra="ignore")

    summary: str = Field(..., min_length=1)
    open_questions: list[str]
    risks: list[str]
    next_steps: list[str]
    confidence: Confidence


class AnalyzeMeta(BaseModel):
    provider_used: str
    latency_ms: int
    fallback_triggered: bool


class AnalyzeResponse(AnalysisContent):
    meta: AnalyzeMeta


class HealthResponse(BaseModel):
    status: str
