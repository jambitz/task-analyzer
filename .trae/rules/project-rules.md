# Global Project Rule — Agent Task Reviewer Monorepo

- **Scope & Simplicity:** Keep the solution strictly scoped to a clean, working MVP . Avoid over-engineering, extra microservices, or heavy abstractions.
- **Monorepo Structure:** Maintain strict separation between `backend/` (FastAPI + Pydantic v2) and `frontend/` (Next.js + TypeScript + Tailwind) aligned by a shared contract.
- **Mock-First & Zero-Key Default:** Ensure `MockProvider` works out of the box without external API keys or network calls. Real LLM providers are optional and fallback safely.
- **Defensive Coding & Security:** Validate all inputs, enforce timeouts and structured outputs, sanitize user text against prompt injection, never expose or log API keys/secrets, and emit structured JSON logs.
- **Workflow Routing:** Whenever modifying backend, frontend, or API schemas, follow the `task-reviewer-dev` skill and consult its relevant reference files before writing code.