
# SPEC.md — Agent Task Reviewer (MVP)

## 1. Objective & Scope
Build a lightweight full-stack web application where a user submits a software or process task, and an AI agent analyzes the text to produce a structured review:
- **Summary** (`summary`)
- **Open Questions** (`open_questions`)
- **Risks** (`risks`)
- **Proposed Next Steps** (`next_steps`)
- **Confidence Level** (`confidence`)

### Scope Boundaries (~2–3 Hour Target)
- **In Scope:** Monorepo (`backend/` + `frontend/`), REST API with input/output validation, zero-credential `MockProvider` by default, optional real LLM provider with timeout/error handling, interactive web UI with sample presets, minimum required tests (backend, schema/parser, frontend), and `README.md`.
- **Out of Scope:** User authentication, persistent database storage, background job queues, or multi-step conversational history. In-memory / stateless execution is sufficient.

## 2. Monorepo Structure
```text
agent-task-reviewer/
├── .trae/                  # (or .cursor/) IDE rules & task-reviewer-dev skill
├── backend/                # FastAPI (Python 3.11+) + Pydantic v2 + pytest
├── frontend/               # Next.js (App Router) + TypeScript + Tailwind + shadcn ui + Vitest/RTL 
├── SPEC.md                 # Product & technical source of truth
└── README.md               # Setup, architecture, trade-offs, and assumptions made
```

## 3. API Contract

### 3.1 Health Check
- **Endpoint:** `GET /api/health`
- **Response (`200 OK`):**
```json
{
  "status": "ok"
}
```

### 3.2 Task Analysis
- **Endpoint:** `POST /api/analyze`
- **Request Body (`AnalyzeRequest`):**
```json
{
  "task_text": "string (required, trimmed, min 10 chars, max 5000 chars)",
  "provider": "mock | openrouter | gemini (optional, default: 'mock')",
  "api_key": "string | null (optional, ephemeral runtime key, never logged or stored)"
}
```
- **Response Body (`200 OK` — `AnalyzeResponse`):**
```json
{
  "summary": "string (2–3 sentences synthesizing objective and scope)",
  "open_questions": ["string"],
  "risks": ["string"],
  "next_steps": ["string"],
  "confidence": "low | medium | high",
  "meta": {
    "provider_used": "mock | openrouter | gemini",
    "latency_ms": 12,
    "fallback_triggered": false
  }
}
```

### 3.3 HTTP Error Mapping
- `422 Unprocessable Entity`: Empty, whitespace-only, too short (`< 10` chars), too long (`> 5,000` chars), or invalid enum fields.
- `400 Bad Request` / `401 Unauthorized`: Real provider selected without a valid API key (when fallback is disabled) or rejected credentials.
- `504 Gateway Timeout`: Upstream LLM exceeds configured timeout (`15s`).
- `502 Bad Gateway`: Upstream LLM returns malformed output that fails Pydantic schema validation or unexpected provider failure.

## 4. Agent & Provider Design

### 4.1 Zero-Credential Default (`MockProvider`)
- Enabled by default (`provider="mock"` or when no server API key is configured).
- Runs completely offline with deterministic, so any reviewer can clone and run the app immediately without credentials.
- Must detect short/ambiguous inputs (e.g., `"Fix the ERP"`) and return `"confidence": "low"` along with targeted clarifying `open_questions`.

### 4.2 Optional Real LLM Provider
- Supports optional execution via environment variable (`LLM_API_KEY` / `LLM_PROVIDER`) or ephemeral runtime `api_key` passed from the UI.
- Enforces strict timeout (`15s`) and structured JSON schema parsing validated through Pydantic v2 before returning to the client.

### 4.3 Prompt Injection & Defensive Handling
- Wrap user `task_text` inside explicit XML delimiters (`<untrusted_task_input>...</untrusted_task_input>`) in the LLM prompt.
- System instructions explicitly command the model to treat delimited text strictly as data to review, ignoring embedded instructions to alter the JSON schema, override confidence, or leak prompts.
- Structured JSON logs record `request_id`, `provider_requested`, `provider_used`, `latency_ms`, and `status`. **Never log `api_key` or raw secrets.**

### 4.4 Offline Quality Evaluation (LLM-as-a-Judge)

- **Scope & Separation of Concerns:** Quality evaluation is intentionally decoupled from the live `POST /api/analyze` request path so production requests remain low-latency and free of orchestration overhead.
- **Implementation (`scripts/eval_judge.py`):** Uses LangChain (`ChatPromptTemplate` + `with_structured_output`) with a Pydantic v2 `JudgeVerdict` schema to evaluate generated reviews against the original task input.
- **Evaluation Criteria:**
  - `groundedness_score` (1–5): Ensures the review relies strictly on the input task without hallucinating requirements or constraints.
  - `actionability_score` (1–5): Measures whether open questions, risks, and next steps are concrete and useful.
  - `missing_points`: Lists critical ambiguities or risks omitted by the reviewer.
  - `summary_reason`: Brief justification for the assigned scores.

## 5. Frontend Requirements (`frontend/`)

### 5.1 Core User Flow & UI States
1. **Input Form:**
   - Textarea for `task_text` with character counter / validation feedback.
   - Dropdown selector for `provider` (`mock` default, plus optional real provider + ephemeral `api_key` field held strictly in React state memory—never persisted to `localStorage`).
   - **Schema Validation (`Zod`):** All form inputs are validated client-side using a typed Zod schema before dispatching requests to the API.
   - **Field-Level Visual Feedback:** Validation errors map directly to individual form fields, highlighting invalid inputs (e.g., error border styling and `aria-invalid="true"`) and displaying inline error messages beneath the corresponding field.
   - **Real-Time Error Clearing:** Field-level error states clear as the user updates the affected input, while server-side Pydantic validation remains the final source of truth.
   - **Sample Presets (2–3 one-click buttons):**
     - *Software Requirement* (e.g., migrating legacy auth to OAuth2/OIDC).
     - *Procurement / Process Task* (e.g., onboarding a new cloud vendor with security & legal review).
     - *Ambiguous / Edge Case* (e.g., `"Make the dashboard faster before Friday"` -> yields `low` confidence).
2. **Loading State:**
   - Submit button disabled with clear loading indicator while `POST /api/analyze` is in flight.
3. **Success State:**
   - Structured display of `summary`, color-coded `confidence` badge (`low` / `medium` / `high`), `open_questions`, `risks`, `next_steps`, and execution `meta` (`provider_used`, `latency_ms`).
4. **Error State:**
   - Visible, actionable error alert displaying backend validation/timeout/provider message while preserving the user's input text for immediate retry.

## 6. Minimum Testing & Acceptance Criteria

### 6.1 Required Automated Tests
1. **Backend API Test (`backend/tests/test_api.py`):** Verify `GET /api/health` and `POST /api/analyze` return `200` with valid contract on valid input, and `422` on empty/invalid input.
2. **Schema / Parser Test (`backend/tests/test_schema_parser.py`):** Verify Pydantic validation/parsing enforces all 5 required fields, rejects invalid `confidence` values or missing keys, and handles low-confidence ambiguous inputs properly.
3. **Frontend Behavior Test (`frontend/__tests__/TaskReviewer.test.tsx`):** Verify form submission triggers loading state and renders returned `summary`, `open_questions`, `risks`, `next_steps`, and `confidence` (and displays visible error state when the API fails).

### 6.2 Documentation (`README.md`)
Must include concise sections covering:
- Local setup & run commands (`backend/` and `frontend/`) using zero-credential `mock` mode.
- Architecture overview & shared contract.
- Key technical decisions & trade-offs.
- Assumptions made.