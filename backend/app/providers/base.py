"""Provider interface shared by the mock and real LLM adapters."""

from __future__ import annotations

from abc import ABC, abstractmethod

from app.schemas import AnalysisContent, AnalyzeRequest


class LLMProvider(ABC):
    name: str = "base"

    @abstractmethod
    async def analyze(self, request: AnalyzeRequest) -> AnalysisContent:
        """Return a validated :class:`AnalysisContent` for the given request."""
        raise NotImplementedError
