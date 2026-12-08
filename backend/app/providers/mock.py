"""Deterministic mock provider.

Runs fully offline with zero credentials so the app is usable out of the box.
Heuristics score how specific a request is and derive a confidence level plus
tailored review content.
"""

from __future__ import annotations

import re

from app.providers.base import LLMProvider
from app.schemas import AnalysisContent, AnalyzeRequest, Confidence

_WORD_RE = re.compile(r"\b[\w'-]+\b")

_SPECIFICITY_HINTS = (
    "must",
    "should",
    "acceptance",
    "criteria",
    "deadline",
    "sla",
    "budget",
    "security",
    "compliance",
    "test",
    "metric",
    "kpi",
    "requirement",
    "scope",
    "stakeholder",
    "rollback",
    "audit",
    "encryption",
    "integration",
    "migration",
)

_CLARIFYING_QUESTIONS = [
    "What concrete outcome or deliverable defines success for this task?",
    "Who are the stakeholders and who owns final approval?",
    "What are the hard constraints (deadline, budget, dependencies)?",
    "What acceptance criteria or metrics will verify completion?",
]

_OPEN_QUESTIONS = [
    "Which existing systems, teams, or data are affected and must stay compatible?",
    "What are the functional and non-functional requirements (performance, security, compliance)?",
    "How will the change be tested, rolled out, and rolled back safely?",
    "Are there observability or on-call implications for the new behavior?",
]

_RISKS = [
    "Undefined requirements may cause rework or scope creep.",
    "Integration and backward-compatibility regressions are a risk.",
    "Insufficient test coverage could allow defects into production.",
    "Security or access-control gaps if threat modeling is skipped.",
]

_NEXT_STEPS = [
    "Clarify requirements and define acceptance criteria.",
    "Draft a design covering API, data, and migration impacts.",
    "Implement behind a feature flag with automated tests.",
    "Plan a staged rollout with monitoring and a rollback path.",
]


def _word_count(text: str) -> int:
    return len(_WORD_RE.findall(text))


def _specificity(text: str) -> float:
    lowered = text.lower()
    words = _word_count(text)
    if words >= 40:
        score = 0.5
    elif words >= 20:
        score = 0.35
    elif words >= 10:
        score = 0.15
    else:
        score = 0.0
    score += min(0.4, sum(1 for hint in _SPECIFICITY_HINTS if hint in lowered) * 0.1)
    return min(1.0, score)


def _confidence_from(score: float) -> Confidence:
    if score < 0.35:
        return "low"
    if score < 0.65:
        return "medium"
    return "high"


def _excerpt(text: str, max_chars: int = 180) -> str:
    cleaned = re.sub(r"\s+", " ", text).strip()
    if len(cleaned) <= max_chars:
        return cleaned
    return cleaned[:max_chars].rsplit(" ", 1)[0] + "..."


def _summary(text: str, confidence: Confidence) -> str:
    opening = f"This task requests: {_excerpt(text)}"
    if not opening.endswith((".", "!", "?")):
        opening += "."
    if confidence == "low":
        closing = (
            "The description is brief and lacks concrete scope, constraints, or "
            "success criteria, so this review stays high-level."
        )
    elif confidence == "medium":
        closing = (
            "The request conveys a clear intent but leaves several details "
            "unspecified that should be resolved before execution."
        )
    else:
        closing = (
            "The request is well-scoped with enough detail to plan execution, "
            "pending confirmation of the items below."
        )
    return f"{opening} {closing}"


def _open_questions(confidence: Confidence) -> list[str]:
    if confidence == "low":
        return list(_CLARIFYING_QUESTIONS)
    return list(_OPEN_QUESTIONS)


def _risks(confidence: Confidence) -> list[str]:
    risks = list(_RISKS)
    if confidence == "low":
        risks.insert(0, "The request is under-specified, so this analysis may miss key constraints.")
    return risks


def _next_steps(confidence: Confidence) -> list[str]:
    steps = list(_NEXT_STEPS)
    if confidence == "low":
        steps.insert(0, "Answer the open questions above to firm up the scope.")
    return steps


class MockProvider(LLMProvider):
    name = "mock"

    async def analyze(self, request: AnalyzeRequest) -> AnalysisContent:
        text = request.task_text.strip()
        confidence = _confidence_from(_specificity(text))
        return AnalysisContent(
            summary=_summary(text, confidence),
            open_questions=_open_questions(confidence),
            risks=_risks(confidence),
            next_steps=_next_steps(confidence),
            confidence=confidence,
        )
