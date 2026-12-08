"""Configuration parsing tests: env toggles, overrides, and defaults."""

from __future__ import annotations

from app.config import DEFAULT_ORIGINS, _parse_bool, load_settings

_ENV_KEYS = (
    "ALLOWED_ORIGINS",
    "LLM_TIMEOUT_SECONDS",
    "LLM_PROVIDER",
    "LLM_API_KEY",
    "LLM_FALLBACK",
)


def _clear_env(monkeypatch) -> None:
    for key in _ENV_KEYS:
        monkeypatch.delenv(key, raising=False)


def test_parse_bool_recognizes_truthy_values() -> None:
    for value in ("1", "true", "TRUE", "Yes", "on", " ON "):
        assert _parse_bool(value) is True


def test_parse_bool_treats_other_values_as_false() -> None:
    for value in (None, "", "0", "no", "off", "maybe"):
        assert _parse_bool(value) is False


def test_load_settings_defaults_when_env_empty(monkeypatch) -> None:
    _clear_env(monkeypatch)
    settings = load_settings()
    assert settings.request_timeout_seconds == 15.0
    assert settings.allowed_origins == DEFAULT_ORIGINS
    assert settings.llm_provider is None
    assert settings.llm_api_key is None
    assert settings.allow_fallback is False


def test_load_settings_reads_environment(monkeypatch) -> None:
    _clear_env(monkeypatch)
    monkeypatch.setenv("ALLOWED_ORIGINS", "http://a:1, http://b:2 ,")
    monkeypatch.setenv("LLM_TIMEOUT_SECONDS", "5")
    monkeypatch.setenv("LLM_PROVIDER", "openrouter")
    monkeypatch.setenv("LLM_API_KEY", "sk-test")
    monkeypatch.setenv("LLM_FALLBACK", "yes")

    settings = load_settings()

    assert settings.allowed_origins == ("http://a:1", "http://b:2")
    assert settings.request_timeout_seconds == 5.0
    assert settings.llm_provider == "openrouter"
    assert settings.llm_api_key == "sk-test"
    assert settings.allow_fallback is True
