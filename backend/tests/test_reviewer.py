"""Reviewer orchestration tests: key resolution, provider building, fallback."""

from __future__ import annotations

import asyncio
import logging

import pytest

import app.services.reviewer as reviewer
from app.config import Settings
from app.exceptions import MissingApiKeyError, ProviderError, ProviderUnavailableError
from app.providers.base import LLMProvider
from app.providers.mock import MockProvider
from app.providers.real import RealProvider
from app.schemas import AnalysisContent, AnalyzeRequest

VALID_TASK = (
    "We must migrate the legacy authentication service to OAuth2 with SSO, token "
    "rotation, and a security review before rollout."
)


class _FailingProvider(LLMProvider):
    name = "openrouter"

    async def analyze(self, request: AnalyzeRequest) -> AnalysisContent:
        raise ProviderUnavailableError(
            "Upstream provider returned an error.", detail="provider said no"
        )


def test_resolve_api_key_prefers_request_key(monkeypatch) -> None:
    monkeypatch.setattr(
        reviewer, "settings", Settings(llm_provider="openrouter", llm_api_key="server-key")
    )
    request = AnalyzeRequest(task_text=VALID_TASK, provider="openrouter", api_key="user-key")
    assert reviewer._resolve_api_key(request) == "user-key"


def test_resolve_api_key_uses_server_key_when_provider_matches(monkeypatch) -> None:
    monkeypatch.setattr(
        reviewer, "settings", Settings(llm_provider="openrouter", llm_api_key="server-key")
    )
    request = AnalyzeRequest(task_text=VALID_TASK, provider="openrouter")
    assert reviewer._resolve_api_key(request) == "server-key"


def test_resolve_api_key_ignores_server_key_for_other_provider(monkeypatch) -> None:
    monkeypatch.setattr(
        reviewer, "settings", Settings(llm_provider="openrouter", llm_api_key="server-key")
    )
    request = AnalyzeRequest(task_text=VALID_TASK, provider="gemini")
    assert reviewer._resolve_api_key(request) is None


def test_build_provider_returns_mock() -> None:
    provider = reviewer._build_provider(AnalyzeRequest(task_text=VALID_TASK, provider="mock"))
    assert isinstance(provider, MockProvider)


def test_build_provider_requires_key_for_real_provider(monkeypatch) -> None:
    monkeypatch.setattr(reviewer, "settings", Settings())
    with pytest.raises(MissingApiKeyError):
        reviewer._build_provider(AnalyzeRequest(task_text=VALID_TASK, provider="gemini"))


def test_build_provider_builds_real_provider_with_request_key(monkeypatch) -> None:
    monkeypatch.setattr(reviewer, "settings", Settings())
    provider = reviewer._build_provider(
        AnalyzeRequest(task_text=VALID_TASK, provider="openrouter", api_key="user-key")
    )
    assert isinstance(provider, RealProvider)
    assert provider.name == "openrouter"


def test_run_analysis_reraises_provider_error_without_fallback(monkeypatch) -> None:
    monkeypatch.setattr(reviewer, "settings", Settings(allow_fallback=False))
    monkeypatch.setattr(reviewer, "_build_provider", lambda _request: _FailingProvider())

    with pytest.raises(ProviderError):
        asyncio.run(reviewer.run_analysis(AnalyzeRequest(task_text=VALID_TASK, provider="openrouter")))


def test_run_analysis_falls_back_to_mock_when_enabled(monkeypatch) -> None:
    monkeypatch.setattr(reviewer, "settings", Settings(allow_fallback=True))
    monkeypatch.setattr(reviewer, "_build_provider", lambda _request: _FailingProvider())

    response = asyncio.run(
        reviewer.run_analysis(AnalyzeRequest(task_text=VALID_TASK, provider="openrouter"))
    )

    assert response.meta.provider_used == "mock"
    assert response.meta.fallback_triggered is True
    assert response.confidence in {"low", "medium", "high"}


def test_run_analysis_logs_provider_fallback_detail(monkeypatch, caplog) -> None:
    monkeypatch.setattr(reviewer, "settings", Settings(allow_fallback=True))
    monkeypatch.setattr(reviewer, "_build_provider", lambda _request: _FailingProvider())

    with caplog.at_level(logging.INFO, logger="app.reviewer"):
        asyncio.run(
            reviewer.run_analysis(AnalyzeRequest(task_text=VALID_TASK, provider="openrouter"))
        )

    fallback_logs = [r for r in caplog.records if r.getMessage() == "provider_fallback"]
    assert fallback_logs, "expected a provider_fallback log line"
    fields = fallback_logs[0].extra_fields
    assert fields["code"] == "provider_unavailable"
    assert fields["detail"] == "provider said no"
