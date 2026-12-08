"""Orchestrates provider selection, optional fallback, latency timing, and logging."""

from __future__ import annotations

import logging
import time
from uuid import uuid4

from app.config import settings
from app.exceptions import MissingApiKeyError, ProviderError
from app.providers.base import LLMProvider
from app.providers.mock import MockProvider
from app.providers.real import RealProvider
from app.schemas import AnalysisContent, AnalyzeMeta, AnalyzeRequest, AnalyzeResponse

logger = logging.getLogger("app.reviewer")


def _resolve_api_key(request: AnalyzeRequest) -> str | None:
    if request.api_key:
        return request.api_key
    if settings.llm_provider == request.provider and settings.llm_api_key:
        return settings.llm_api_key
    return None


def _build_provider(request: AnalyzeRequest) -> LLMProvider:
    if request.provider == "mock":
        return MockProvider()
    api_key = _resolve_api_key(request)
    if not api_key:
        raise MissingApiKeyError(f"Provider '{request.provider}' requires an API key.")
    return RealProvider(request.provider, api_key, settings.request_timeout_seconds)


def _log(request_id: str, request: AnalyzeRequest, provider_used: str, latency_ms: int, status: str) -> None:
    logger.info(
        "analyze_request",
        extra={
            "extra_fields": {
                "request_id": request_id,
                "provider_requested": request.provider,
                "provider_used": provider_used,
                "latency_ms": latency_ms,
                "status": status,
            }
        },
    )


async def run_analysis(request: AnalyzeRequest, request_id: str | None = None) -> AnalyzeResponse:
    request_id = request_id or uuid4().hex[:12]
    start = time.perf_counter()
    provider_used = request.provider
    fallback_triggered = False
    status = "ok"

    provider = _build_provider(request)
    try:
        content: AnalysisContent = await provider.analyze(request)
    except ProviderError as exc:
        if not settings.allow_fallback:
            latency_ms = int((time.perf_counter() - start) * 1000)
            _log(request_id, request, provider_used, latency_ms, "error")
            raise
        
        logger.info(
            "provider_fallback",
            extra={
                "extra_fields": {
                    "request_id": request_id,
                    "provider_requested": request.provider,
                    "code": exc.code,
                    "detail": exc.detail,
                }
            },
        )
        provider_used = "mock"
        fallback_triggered = True
        status = "fallback"
        content = await MockProvider().analyze(request)

    latency_ms = int((time.perf_counter() - start) * 1000)
    _log(request_id, request, provider_used, latency_ms, status)
    return AnalyzeResponse(
        **content.model_dump(),
        meta=AnalyzeMeta(
            provider_used=provider_used,
            latency_ms=latency_ms,
            fallback_triggered=fallback_triggered,
        ),
    )
