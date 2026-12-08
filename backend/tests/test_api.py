"""API-level contract tests for the health and analyze endpoints."""

from __future__ import annotations

from fastapi.testclient import TestClient

from app.main import app

client = TestClient(app)

VALID_TASK = (
    "We must migrate the legacy authentication service to OAuth2 and OIDC, with "
    "acceptance criteria covering SSO, token rotation, and a security review before rollout."
)
REQUIRED_RESPONSE_KEYS = {"summary", "open_questions", "risks", "next_steps", "confidence", "meta"}


def test_health_returns_ok() -> None:
    response = client.get("/api/health")
    assert response.status_code == 200
    assert response.json() == {"status": "ok"}


def test_analyze_valid_input_returns_full_contract() -> None:
    response = client.post("/api/analyze", json={"task_text": VALID_TASK})
    assert response.status_code == 200
    body = response.json()
    assert REQUIRED_RESPONSE_KEYS.issubset(body.keys())
    assert body["confidence"] in {"low", "medium", "high"}
    assert isinstance(body["open_questions"], list)
    assert isinstance(body["risks"], list)
    assert isinstance(body["next_steps"], list)
    assert body["meta"]["provider_used"] == "mock"
    assert body["meta"]["fallback_triggered"] is False
    assert isinstance(body["meta"]["latency_ms"], int)


def test_analyze_defaults_provider() -> None:
    response = client.post("/api/analyze", json={"task_text": VALID_TASK})
    assert response.status_code == 200
    assert response.json()["meta"]["provider_used"] == "mock"


def test_analyze_rejects_empty_input() -> None:
    assert client.post("/api/analyze", json={"task_text": ""}).status_code == 422


def test_analyze_rejects_whitespace_only_input() -> None:
    assert client.post("/api/analyze", json={"task_text": "              "}).status_code == 422


def test_analyze_rejects_too_short_input() -> None:
    assert client.post("/api/analyze", json={"task_text": "short"}).status_code == 422


def test_analyze_rejects_too_long_input() -> None:
    assert client.post("/api/analyze", json={"task_text": "x" * 5_001}).status_code == 422


def test_analyze_rejects_invalid_provider_enum() -> None:
    response = client.post("/api/analyze", json={"task_text": VALID_TASK, "provider": "gemmini"})
    assert response.status_code == 422


def test_analyze_gemini_provider_without_key_returns_400() -> None:
    response = client.post("/api/analyze", json={"task_text": VALID_TASK, "provider": "gemini"})
    assert response.status_code == 400
    assert response.json()["error"] == "missing_api_key"


def test_analyze_openrouter_provider_without_key_returns_400() -> None:
    response = client.post("/api/analyze", json={"task_text": VALID_TASK, "provider": "openrouter"})
    assert response.status_code == 400
    assert response.json()["error"] == "missing_api_key"


def test_validation_error_does_not_echo_secret_values() -> None:
    response = client.post("/api/analyze", json={"task_text": VALID_TASK, "api_key": 123456789})
    assert response.status_code == 422
    assert "123456789" not in response.text
