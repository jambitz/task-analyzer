"""Schema/parser and mock-provider behavior tests."""

from __future__ import annotations

import asyncio

import pytest
from pydantic import ValidationError

from app.providers.mock import MockProvider
from app.schemas import AnalysisContent, AnalyzeRequest

DETAILED_TASK = (
    "We must migrate the legacy authentication service to OAuth2 and OIDC. The system "
    "should support SSO, token rotation, and must pass a security review with clear "
    "acceptance criteria and rollback plan before rollout."
)


def _run(coro):
    return asyncio.run(coro)


def test_analysis_content_requires_all_fields() -> None:
    with pytest.raises(ValidationError):
        AnalysisContent(
            summary="A summary.",
            open_questions=[],
            risks=[],
            # next_steps and confidence intentionally missing
        )


def test_analysis_content_rejects_invalid_confidence() -> None:
    with pytest.raises(ValidationError):
        AnalysisContent(
            summary="A summary.",
            open_questions=[],
            risks=[],
            next_steps=[],
            confidence="very-high",
        )


def test_request_rejects_whitespace_only_text() -> None:
    with pytest.raises(ValidationError):
        AnalyzeRequest(task_text="          ")


def test_request_trims_task_text() -> None:
    request = AnalyzeRequest(task_text="   A valid task description here.   ")
    assert request.task_text == "A valid task description here."


def test_mock_ambiguous_input_is_low_confidence_with_questions() -> None:
    result = _run(MockProvider().analyze(AnalyzeRequest(task_text="Fix the ERP")))
    assert result.confidence == "low"
    assert len(result.open_questions) > 0


def test_mock_short_process_input_is_low_confidence() -> None:
    result = _run(MockProvider().analyze(AnalyzeRequest(task_text="Make the dashboard faster before Friday")))
    assert result.confidence == "low"


def test_mock_detailed_input_is_not_low_confidence() -> None:
    result = _run(MockProvider().analyze(AnalyzeRequest(task_text=DETAILED_TASK)))
    assert result.confidence in {"medium", "high"}


def test_mock_output_is_deterministic() -> None:
    provider = MockProvider()
    request = AnalyzeRequest(task_text=DETAILED_TASK)
    first = _run(provider.analyze(request))
    second = _run(provider.analyze(request))
    assert first.model_dump() == second.model_dump()
