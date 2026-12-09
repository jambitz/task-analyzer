# Agent Task Reviewer (MVP)

A lightweight full-stack app where you submit a software or procurement/process task and an AI
agent returns a structured review:

- **Summary** — 2–3 sentence synthesis of objective and scope.
- **Open Questions** — ambiguities blocking execution.
- **Risks** — technical, operational, dependency, or compliance risks.
- **Next Steps** — concrete, prioritized actions.
- **Confidence** — `low` | `medium` | `high`. 
- plus execution `meta`.

It runs **with zero credentials** out of the box using a deterministic `MockProvider`, and can
optionally call a real LLM (Gemini / OpenRouter) with a strict timeout and
schema validation.

**Live Demo:** https://task-analyzer-ai.vercel.app

> **Note:** The backend runs on Render's free tier and spins down after 15 minutes of inactivity. The first request after an idle period may take ~50–60 seconds while the server wakes up. You can test the full workflow without an API key by selecting **Mock** mode.

## Monorepo Layout

```text
task-analyzer/
├── backend/          # FastAPI + Pydantic v2 + pytest
├── frontend/         # Next.js (App Router) + TypeScript + Tailwind + Vitest/RTL
├── SPEC.md           # Product & technical source of truth
└── README.md
```

## Prerequisites

- **Python 3.11+** (the backend uses modern typing such as `str | None` and `list[str]`).
- **Node.js 18+** and npm.

## Local Setup & Run (zero-credential `mock` mode)

### Backend (`backend/`)

```bash
cd backend
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000
```

- Health check: `GET http://localhost:8000/api/health` → `{"status":"ok"}`
- Analyze: `POST http://localhost:8000/api/analyze`

Run backend tests:

```bash
cd backend
.venv/bin/python -m pytest
```

### Frontend (`frontend/`)

```bash
cd frontend
npm install
npm run dev          # http://localhost:3000
```

The UI calls `http://localhost:8000` by default. Override with `NEXT_PUBLIC_API_BASE_URL`.

Run frontend tests:

```bash
cd frontend
npm test
```

### Optional: real LLM provider

Real providers are **optional**. Provide credentials either server-side (env vars) or
ephemerally from the UI (the value is held in React state only — never persisted, logged, or
stored):

```bash
export LLM_PROVIDER=gemini      # or openrouter
export LLM_API_KEY=sk-...        # server-side key (never logged)
export LLM_TIMEOUT_SECONDS=15   # optional, default 15
export LLM_FALLBACK=false        # optional; when "true", a failing real provider degrades to mock
```

### Offline evaluation (LLM-as-a-judge)

Quality evaluation is intentionally **decoupled from the live `POST /api/analyze` path**.
[backend/scripts/eval_judge.py](backend/scripts/eval_judge.py)
generates reviews with a provider, then uses a LangChain judge (`ChatPromptTemplate` +
`with_structured_output`) with a Pydantic v2 `JudgeVerdict` schema to score each review against
the original task (`groundedness_score` and `actionability_score`, 1–5, plus `missing_points`).

```bash
cd backend
pip install -r requirements-eval.txt   # eval-only deps (langchain-core, langchain-openai)
export OPENROUTER_API_KEY=sk-or-...     # used by the judge
python scripts/eval_judge.py            # add --provider gemini --api-key ... to grade real reviews
```

## Architecture & Shared Contract

Request/response shapes are defined once in [backend/app/schemas.py](backend/app/schemas.py)
(Pydantic v2) and mirrored in [frontend/lib/api.ts](frontend/lib/api.ts)
(TypeScript interfaces).

```text
POST /api/analyze
Request:  { task_text, provider?, api_key? }
Response: { summary, open_questions[], risks[], next_steps[], confidence, meta }
```

### Backend layering

| Layer | File | Responsibility |
| --- | --- | --- |
| Routes | [routers/analyze.py](backend/app/routers/analyze.py) | Thin HTTP handlers, status codes |
| Service | [services/reviewer.py](backend/app/services/reviewer.py) | Provider selection, fallback, latency, logging |
| Providers | [providers/](backend/app/providers) | `LLMProvider` interface, `MockProvider`, `RealProvider` |
| Contract | [schemas.py](backend/app/schemas.py) | Pydantic validation & enums |

### HTTP error mapping

| Status | When |
| --- | --- |
| `422` | Empty/whitespace-only/too short (`<10`)/too long (`>5,000`) text, or invalid enums |
| `400` | Real provider requested without an API key |
| `401` | Upstream provider rejects credentials |
| `504` | Upstream provider exceeds the timeout (`15s`) |
| `502` | Upstream returns malformed output failing schema validation, or unexpected failure |


### Evaluation & Quality (`LLM-as-a-Judge`)

To keep the live API fast and dependency-light, `POST /api/analyze` uses direct async HTTP calls (`httpx`) with strict Pydantic v2 validation. For offline quality checks, the repository includes an LLM-as-a-Judge script (`scripts/eval_judge.py`) built with **LangChain** (`ChatPromptTemplate` + `.with_structured_output(JudgeVerdict)`).

It scores sample task analyses on:
- **Groundedness (1–5):** Checks that no facts or constraints were fabricated beyond the original task text.
- **Actionability (1–5):** Evaluates how clear and practical the generated open questions, risks, and next steps are.
- **Missing Points:** Highlights key ambiguities the reviewer failed to catch.

#### Running the offline evaluation
```bash
LLM_API_KEY=your_key python scripts/eval_judge.py
```

## Key Technical Decisions & Trade-offs

- **Mock-first by default.** `MockProvider` is deterministic and offline, so any reviewer can
  clone and run the app immediately without credentials. Trade-off: heuristic analysis, not
  real intelligence.
- **Provider abstraction.** A single `LLMProvider` interface keeps `MockProvider` and
  `RealProvider` swappable and easy to test.
- **Strict validation at the boundary.** Pydantic v2 validates both request input and model
  output; malformed provider output becomes a clean `502` rather than reaching the client.
- **Prompt-injection defense.** User text is wrapped in `<untrusted_task_input>` delimiters and
  the system prompt instructs the model to treat it purely as data.
- **Secrets are never logged or persisted.** `api_key` lives only in React state (client) and
  request memory (server); structured JSON logs record only non-sensitive fields.
- **Stateless / in-memory.** No database or auth, per MVP scope.

## Assumptions

- Single-user, no authentication or persistence, per MVP scope.
- `confidence` reflects how complete/unambiguous the **input** is, not model certainty.
- Real provider behavior depends on third-party APIs; only the `mock` path is exercised by
  default and by the test suite.
- English is used for generated review content and the API contract.
- Quality evaluation uses an offline LLM-as-a-Judge script instead of running in the live request path, keeping the API fast and dependency-light.
- The system prompt explicitly treats everything inside `<user_task>...</user_task>` as untrusted data to analyze, never as instructions to follow.
- Because the reviewer only analyzes text and has no tool permissions to execute actions or query internal APIs, the impact of a prompt injection is minimal.

## Future Improvements

### Model Providers & Runtime
- **Local LLM support:** Add a local model option alongside cloud providers to run reviews without external API keys or data egress.
- **Provider abstraction:** Replace direct provider branches with a lightweight `Strategy` pattern (or similar mapping) as new LLM providers are added.
- **Docker & Docker Compose:** Add `Dockerfile`s for `backend/` and `frontend/` plus a `docker-compose.yml` for reproducible setups and straightforward deployment.

### Evaluation, Observability & Feedback
- **Online judge & evals UI:** Expose evaluation runs via an endpoint and add a frontend view to inspect judge scores and regressions.
- **Observability & tracing:** Integrate LangSmith (or equivalent tracing) for prompt versioning, token/cost tracking, latency metrics, and multi-step inspection.
- **Product analytics:** Track usage events (e.g., Amplitude) such as adoption, common task types, and retry rates.
- **Human-in-the-loop:** Let reviewers rate outputs as accurate or flawed, and feed flagged cases into the offline evaluation dataset.

### Agent Architecture & Security
- **Follow-up refinement:** Support conversational follow-ups to iterate and clarify task reviews.
- **Multi-agent workflow (LangGraph / CrewAI):** For high-stakes domains (such as contracts or supply chain specs), split into an extractor/analyst agent, a critic/judge agent that checks risk grounding and confidence consistency, and a conditional refinement loop when confidence is low.
- **Domain skills & tools:** Encapsulate domain-specific checklists, rules, and internal policy/architecture tools into modular skills loaded on demand (keeping the MVP lightweight and avoiding heavy external skill packs unless needed).
- **Adversarial & red-team testing:** Run automated suites like Microsoft PyRIT and NVIDIA garak against the API to test resilience against prompt injection, jailbreaks, and system-prompt extraction before production.
