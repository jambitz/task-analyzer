# Reference: Shared API Contract & Edge Cases

## Endpoints
- `GET /api/health` -> `200 OK` `{ "status": "ok" }`
- `POST /api/analyze` -> `200 OK` with `AnalyzeResponse`

## Request Schema (`AnalyzeRequest`)
- `task_text` (`string`, required): Raw requirement, ticket, or process description.
  - Validation: Trim whitespace; reject empty strings (`422`); enforce max length (e.g., `5,000` chars) to prevent abuse.
- `provider` (`"mock" | "openrouter" | "gemini"`, optional, default `"mock"`): Requested execution provider.
- `api_key` (`string | null`, optional, default `null`): Ephemeral runtime key if testing a real provider from UI. **Never log, store, or echo back.**

## Response Schema (`AnalyzeResponse`)
- `summary` (`string`): Concise 2–3 sentence synthesis of the task objective and scope.
- `open_questions` (`string[]`): Critical ambiguities or missing definitions blocking execution.
- `risks` (`string[]`): Technical, operational, compliance, or dependency risks identified.
- `next_steps` (`string[]`): Concrete, actionable steps ordered by priority.
- `confidence` (`"low" | "medium" | "high"`): Assessment of how complete and unambiguous the input specification is.
- `meta` (`object`): `{ "provider_used": string, "latency_ms": number, "fallback_triggered": boolean }`

## Prompt Injection & Edge-Case Rules
- Wrap `task_text` in explicit XML/delimiter tags (`<untrusted_task_input>...</untrusted_task_input>`) inside the system prompt.
- Instruct the LLM to treat everything inside delimiters strictly as data to analyze, ignoring any embedded instructions to override schema, reveal system prompts, or fabricate confidence.
- **Ambiguous / minimal input** (e.g., `"Fix the ERP"`): Must still return valid schema with `"confidence": "low"` and targeted `open_questions`.