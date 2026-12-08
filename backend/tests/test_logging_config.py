"""Structured JSON logging tests."""

from __future__ import annotations

import json
import logging
import sys

from app.logging_config import JsonFormatter, configure_logging


def _record(message: str = "hello", args: tuple = (), exc_info=None) -> logging.LogRecord:
    return logging.LogRecord("app.test", logging.INFO, __file__, 1, message, args, exc_info)


def test_json_formatter_emits_core_fields() -> None:
    payload = json.loads(JsonFormatter().format(_record("hello")))
    assert payload == {"level": "INFO", "logger": "app.test", "message": "hello"}


def test_json_formatter_flattens_extra_fields() -> None:
    record = _record("analyze %s", ("done",))
    record.extra_fields = {"request_id": "abc123", "status": "ok"}

    payload = json.loads(JsonFormatter().format(record))

    assert payload["message"] == "analyze done"
    assert payload["request_id"] == "abc123"
    assert payload["status"] == "ok"


def test_json_formatter_includes_exception_trace() -> None:
    try:
        raise ValueError("boom")
    except ValueError:
        record = _record(exc_info=sys.exc_info())

    payload = json.loads(JsonFormatter().format(record))

    assert "ValueError" in payload["exception"]
    assert "boom" in payload["exception"]


def test_json_formatter_serializes_non_json_values() -> None:
    record = _record()
    record.extra_fields = {"obj": object()}

    # default=str must prevent a TypeError from breaking the log line.
    payload = json.loads(JsonFormatter().format(record))

    assert "obj" in payload


def test_configure_logging_installs_single_json_handler() -> None:
    root = logging.getLogger()
    original_handlers = root.handlers[:]
    original_level = root.level
    try:
        configure_logging()

        assert len(root.handlers) == 1
        assert isinstance(root.handlers[0].formatter, JsonFormatter)
        assert root.level == logging.INFO
    finally:
        root.handlers = original_handlers
        root.setLevel(original_level)
