---
name: task-reviewer-dev
description: Development workflow and architectural standards for the Agent Task Reviewer monorepo (FastAPI backend, Next.js frontend, and shared API contract). Use when creating or modifying endpoints, schemas, LLM providers, UI components, or tests.
---

# Skill: Agent Task Reviewer Development Workflow

Follow progressive disclosure—read ONLY the reference file(s) relevant to the current task before implementing changes:

1. **Modifying API inputs, outputs, validation rules, or mock fixtures:**
   - Read `references/api-contract.md` first.
   - Synchronize changes across **all three** layers in the same pass: Pydantic schemas (`backend/`), TypeScript interfaces (`frontend/`), and `MockProvider` sample outputs.

2. **Working on `backend/` (FastAPI routes, services, LLM providers, logging, or pytest):**
   - Read `references/backend-fastapi.md`.

3. **Working on `frontend/` (Next.js App Router, React components, state, or API client):**
   - Read `references/frontend-nextjs.md`.

## Verification Checklist Before Completing Any Task
- Does the app still run with zero external credentials using `MockProvider`?
- Are all 5 required response fields (`summary`, `open_questions`, `risks`, `next_steps`, `confidence`) strictly typed and validated?
- Are errors handled gracefully without leaking stack traces or API keys?