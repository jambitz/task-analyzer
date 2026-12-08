# Reference: FastAPI & Python Backend Standards

## Architecture & Layering
- `app/main.py`: FastAPI initialization, CORS config, global exception handlers, router registration.
- `app/schemas.py`: Pydantic v2 `BaseModel` definitions with `Field(...)` constraints and `Literal` enums.
- `app/providers/`:
  - `base.py`: `LLMProvider` protocol/ABC defining `async def analyze(request: AnalyzeRequest) -> AnalysisResult`.
  - `mock.py`: Deterministic `MockProvider` requiring zero credentials or network calls.
  - `real.py`: Optional real LLM adapter enforcing strict timeouts (`15s`–`20s`) and structured output parsing.
- `app/services/reviewer.py`: Orchestrates provider selection, fallback-to-mock handling (if enabled/appropriate), latency timing, and structured logging.

## Python & FastAPI Conventions
- **Modern Typing:** Use native Python 3.11+ type hints (`list[str]`, `str | None`, `Literal[...]`).
- **Thin Routers:** Keep route handlers focused on HTTP status codes and dependency injection; put business/provider logic in `services/`.
- **Error Mapping:** Map invalid inputs to `422`, upstream LLM auth errors to `401`/`400`, upstream timeouts to `504`, and unexpected provider errors to `502` with clean JSON error messages (no tracebacks).
- **Structured JSON Logging:** Log `request_id`, `provider_requested`, `provider_used`, `latency_ms`, and `status`. Scrub or omit `api_key` and raw sensitive payloads.