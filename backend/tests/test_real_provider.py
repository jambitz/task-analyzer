"""Real provider adapter tests: error extraction, HTTP mapping, output parsing."""

from __future__ import annotations

import json

import httpx
import pytest

from app.exceptions import (
    ProviderAuthError,
    ProviderBadRequestError,
    ProviderOutputError,
    ProviderUnavailableError,
)
from app.providers.real import RealProvider

_REQUEST = httpx.Request("POST", "https://openrouter.ai/api/v1/chat/completions")

_VALID_CONTENT = {
    "summary": "A summary.",
    "open_questions": ["q1"],
    "risks": ["r1"],
    "next_steps": ["s1"],
    "confidence": "medium",
}


def _response(status: int, **kwargs) -> httpx.Response:
    return httpx.Response(status, request=_REQUEST, **kwargs)


def test_extract_error_detail_reads_openai_style_message() -> None:
    resp = _response(400, json={"error": {"message": "No endpoints found", "code": 400}})
    assert RealProvider._extract_error_detail(resp) == "No endpoints found"


def test_extract_error_detail_falls_back_to_error_code() -> None:
    resp = _response(400, json={"error": {"code": 400}})
    assert RealProvider._extract_error_detail(resp) == "400"


def test_extract_error_detail_handles_string_error() -> None:
    resp = _response(400, json={"error": "bad request"})
    assert RealProvider._extract_error_detail(resp) == "bad request"


def test_extract_error_detail_handles_top_level_message() -> None:
    resp = _response(400, json={"message": "rate limited"})
    assert RealProvider._extract_error_detail(resp) == "rate limited"


def test_extract_error_detail_falls_back_to_raw_text() -> None:
    resp = _response(502, text="<html>gateway error</html>")
    assert RealProvider._extract_error_detail(resp) == "<html>gateway error</html>"


def test_extract_error_detail_truncates_long_text() -> None:
    resp = _response(500, text="x" * 900)
    assert len(RealProvider._extract_error_detail(resp)) == 500


@pytest.mark.parametrize(
    ("status", "expected"),
    [
        (401, ProviderAuthError),
        (403, ProviderAuthError),
        (400, ProviderBadRequestError),
        (500, ProviderUnavailableError),
    ],
)
def test_map_http_error_maps_status_to_exception(status: int, expected: type) -> None:
    response = _response(status, json={"error": {"message": "boom"}})
    exc = httpx.HTTPStatusError("err", request=_REQUEST, response=response)

    mapped = RealProvider._map_http_error(exc)

    assert isinstance(mapped, expected)
    assert mapped.detail == "boom"


def test_parse_accepts_plain_json() -> None:
    content = RealProvider._parse(json.dumps(_VALID_CONTENT))
    assert content.confidence == "medium"
    assert content.summary == "A summary."


def test_parse_accepts_fenced_json_block() -> None:
    raw = "```json\n" + json.dumps(_VALID_CONTENT) + "\n```"
    content = RealProvider._parse(raw)
    assert content.summary == "A summary."


def test_parse_malformed_json_raises_with_detail() -> None:
    with pytest.raises(ProviderOutputError) as info:
        RealProvider._parse("not json at all")
    assert "not json at all" in info.value.detail


def test_parse_schema_violation_raises_with_detail() -> None:
    with pytest.raises(ProviderOutputError) as info:
        RealProvider._parse(json.dumps({"summary": "only summary"}))
    assert "Field required" in info.value.detail
    assert "open_questions" in info.value.detail
