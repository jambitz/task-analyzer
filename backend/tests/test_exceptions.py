"""Error-code and HTTP-status contract for provider exceptions."""

from __future__ import annotations

import pytest

from app.exceptions import (
    MissingApiKeyError,
    ProviderAuthError,
    ProviderBadRequestError,
    ProviderError,
    ProviderOutputError,
    ProviderTimeoutError,
    ProviderUnavailableError,
)


@pytest.mark.parametrize(
    ("exc_cls", "code", "status_code"),
    [
        (ProviderError, "provider_error", 502),
        (MissingApiKeyError, "missing_api_key", 400),
        (ProviderAuthError, "provider_auth_error", 401),
        (ProviderBadRequestError, "provider_bad_request", 400),
        (ProviderTimeoutError, "provider_timeout", 504),
        (ProviderOutputError, "provider_bad_output", 502),
        (ProviderUnavailableError, "provider_unavailable", 502),
    ],
)
def test_provider_error_exposes_clean_code_and_status(
    exc_cls: type, code: str, status_code: int
) -> None:
    error = exc_cls("clean message")
    assert error.code == code
    assert error.status_code == status_code
    assert error.message == "clean message"
    assert error.detail is None


def test_provider_error_carries_detail_for_logs_only() -> None:
    error = ProviderUnavailableError("clean message", detail="provider raw text")
    assert error.detail == "provider raw text"
    assert str(error) == "clean message"
