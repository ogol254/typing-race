# Agent instructions

## Project goal
Build a small, accessible typing-practice web app where people can take timed tests, review WPM and accuracy, and track their results over time. Supabase Auth Google sign-in enables cloud history; the core test should remain usable without signing in. Deploy the frontend to Netlify.

## Product constraints
- Keep the first release focused: a solo test, saved results, personal progress, basic result insights, and light/dark themes. Defer public leaderboards.
- Treat the PRD and architecture documents in `docs/` as the source of truth. If implementation reveals a conflict, call it out and update the documents with the code.
- No leaderboards, multiplayer racing, social features, subscriptions, or AI-generated prompts in the MVP unless the product owner asks.
- Make the active typing experience fast, keyboard-first, responsive, and usable on mobile.

## Engineering conventions
- Use TypeScript with strict checks and small, cohesive modules.
- Keep timing and scoring calculations in pure functions, separate from UI and persistence.
- Use semantic HTML, visible focus states, accessible labels, and respect `prefers-reduced-motion`.
- Never put Supabase service-role/secret keys in client code. Browser code may use the Supabase project URL and publishable key; enforce row ownership with Postgres RLS.
- Validate data at persistence boundaries. A saved result belongs to its authenticated user and cannot be reassigned by client input.
- Prefer explicit loading, empty, error, and offline states over silent failures.
- Keep dependencies modest and explain why a new runtime dependency is needed.

## Working workflow
1. Read the relevant product and architecture docs before implementation.
2. State assumptions when requirements are underspecified; do not expand MVP scope silently.
3. For features, define acceptance criteria and update relevant docs where behavior or data contracts change.
4. Add focused tests for scoring, timer state transitions, and data validation when implementation begins. Do not claim tests passed unless they were run.
5. Run the repository's documented checks before proposing completion and report any checks not run.

## Key references
- `docs/product/PRD.md` — goals, scope, user stories, and acceptance criteria.
- `docs/product/REQUIREMENTS.md` — functional and non-functional requirements.
- `docs/product/USE_CASES.md` — actors, primary flows, and alternate paths.
- `docs/design/UX.md` — screen behavior, visual direction, accessibility.
- `docs/architecture/ARCHITECTURE.md` — system design and technology choices (Netlify + Supabase).
- `docs/architecture/DATA_MODEL.md` — result schema and privacy rules.
- `docs/architecture/IMPLEMENTATION_PLAN.md` — staged delivery plan.
