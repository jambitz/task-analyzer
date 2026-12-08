"""Domain exceptions mapped to clean HTTP responses (no tracebacks leaked)."""

from __future__ import annotations


class ProviderError(Exception):
    """Base class for upstream provider failures."""

    status_code = 502
    code = "provider_error"

    def __init__(self, message: str, detail: str | None = None) -> None:
        super().__init__(message)
        self.message = message
        self.detail = detail


class MissingApiKeyError(ProviderError):
    status_code = 400
    code = "missing_api_key"


class ProviderAuthError(ProviderError):
    status_code = 401
    code = "provider_auth_error"


class ProviderBadRequestError(ProviderError):
    status_code = 400
    code = "provider_bad_request"


class ProviderTimeoutError(ProviderError):
    status_code = 504
    code = "provider_timeout"


class ProviderOutputError(ProviderError):
    status_code = 502
    code = "provider_bad_output"


class ProviderUnavailableError(ProviderError):
    status_code = 502
    code = "provider_unavailable"
