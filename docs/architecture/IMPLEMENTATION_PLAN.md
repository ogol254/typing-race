# MVP implementation plan

## Stage 0 — Foundation
- Select and initialize the frontend stack (recommended React + Vite + TypeScript).
- Add lint/typecheck/build scripts and environment variable template with placeholders only.
- Establish semantic theme tokens, routes or view switching, and responsive shell.

**Done when:** a blank application shell runs locally in both themes and required Firebase setup is documented.

## Stage 1 — Test engine
- Add bundled passage catalog and duration selection.
- Implement pure scoring and a monotonic-clock test state machine.
- Build ready, active, completed, and retry UI.
- Cover timing, corrections, WPM/accuracy formulas, zero-input behavior, and end conditions with focused tests.

**Done when:** a guest can complete and retry a test and the result matches the scoring specification.

## Stage 2 — Identity and persistence
- Configure Firebase Authentication Google provider.
- Add auth state and sign-in/out affordances.
- Implement per-user Firestore result repository and restrictive rules.
- Show saving/saved/error states while preserving guest result in memory.

**Done when:** signed-in results survive reload; guest mode remains functional; cross-user access is denied by rules.

## Stage 3 — Progress and polish
- Add progress summaries and recent-session trend with accessible text alternative.
- Complete theme preference persistence, mobile layout, keyboard interaction, and error/empty states.
- Add deployment/configuration instructions and verify production build.

**Done when:** MVP acceptance criteria in `docs/product/REQUIREMENTS.md` are satisfied.

## Suggested issue sequence
1. Establish app shell and design tokens.
2. Implement timer, typing input, and scoring.
3. Add result and retry experience.
4. Add Google sign-in and Firestore persistence/security rules.
5. Add progress history and summaries.
6. Finish accessibility, responsive behavior, themes, and deployment documentation.
