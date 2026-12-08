# Reference: TypeScript, JavaScript, React & Next.js Conventions

## Golden Rule for `useEffect`
- **Only use `useEffect` when genuinely required to synchronize with something external to React** (e.g., browser APIs, external subscriptions, or imperative DOM integrations).
- **Never** use `useEffect` for derived state, filtering/formatting data, or triggering form submissions—compute derived values during render and handle actions directly inside event handlers.

## React Conventions
- **Component Composition & Single Responsibility:** Keep components small, focused, and declarative; extract repeated UI blocks or complex conditional sections into dedicated subcomponents.
- **Minimal & Derived State:** Store only the minimal source-of-truth state in `useState`/`useReducer`; compute derived values directly during render instead of syncing duplicate state.
- **Props & Keys:** Type component props explicitly with `interface` or `type` (preferring `readonly` props), avoid mutating props, and use stable, unique IDs for list `key`s instead of array indices when items can reorder or change.
- **Event Handlers & Custom Hooks:** Name event handlers clearly (`handleSubmit`, `handleSelectPreset`) and extract reusable stateful logic into `use*` hooks only when it genuinely simplifies multiple components.

## TypeScript & JavaScript Conventions
- **Strict Typing:** Keep `strict: true` enabled. Avoid `any`; use `unknown` and narrow types explicitly before reading properties.
- **Immutability & Pure Helpers:** Prefer `const`, `readonly`, and non-mutating array/object operations. Keep data-shaping or formatting helpers pure and outside render/event handlers when reusable.
- **Control Flow & Async Safety:** Use early returns to reduce nesting, handle `async/await` with explicit error handling, and check HTTP response status before parsing payloads.
- **Naming & Exports:** Use `PascalCase` for components, types, and interfaces; `camelCase` for variables, functions, and hooks; prefer named exports for reusable modules.

## Next.js Conventions
- **Server vs. Client Boundaries:** Keep layouts and static shells as Server Components by default; apply `"use client"` only where browser APIs or client interactivity require it.
- **Environment Variables:** Never prefix private keys or secrets with `NEXT_PUBLIC_*`.