# MVP implementation plan

## Stage 0 — Foundation
- Set up the chosen TypeScript frontend stack and core scripts for Netlify deployment.
- Add local test, typecheck, and build scripts for the shell.
- Issue #1 establishes semantic theme tokens, persisted light/dark/system appearance, and a responsive Test and Progress shell. Test is a placeholder and Progress shows an empty history state. Backend configuration belongs to Stage 2.

**Done when:** the shell runs locally in both themes and the Netlify build settings are documented.

## Stage 1 — Test engine and insights
- Add bundled passage pools for Easy, Medium, and Hard and duration selection (15/30/60 seconds).
- Implement pure scoring and a monotonic-clock test state machine.
- Issue #4 provides the ready and active views and final aggregate scores. Issue #5 presents those scores, explains the unsaved guest state, and provides keyboard-accessible retry.
- In a follow-up, capture bounded pace samples and missed-key counts without retaining raw input, then render the insights with accessible text equivalents. Until then, the result screen explains that these data are unavailable.
- Cover timing, corrections, WPM/accuracy formulas, zero-input behavior, and end conditions with focused tests.

**Done when:** a guest can complete and retry a test, inspect scores and insights, and results match the scoring specification.

## Stage 2 — Identity and persistence
- Configure Supabase Auth with Google provider and redirect URLs for localhost, Netlify production, and deploy previews.
- Configure Supabase Auth email templates only if email-based sign-in/verification is enabled; no separate transactional email service is planned.
- Create a versioned Supabase migration for `test_results`, constraints, indexes, required grants, and RLS policies.
- Implement per-user Postgres repository and restrictive RLS.
- Show saving/saved/error states while preserving guest result in memory.

**Done when:** signed-in results survive reload; guest mode remains functional; cross-user access is denied by RLS.

## Stage 3 — Progress and polish
- Add progress summaries and recent-session trend with accessible text alternative.
- Verify mobile layout, keyboard interaction, and error/empty states across the completed MVP.
- Document Netlify environment variables, preview URL redirects, Supabase setup, and production build steps.
- Verify production build and deployment configuration.

**Done when:** MVP acceptance criteria in `docs/product/REQUIREMENTS.md` are satisfied.

## Phase 2 — Leaderboard (deferred)
Before implementing the public leaderboard shown in the inspiration screenshots, define opt-in display identity, moderation, rate limits, score validation, and privacy boundaries. Client-submitted personal metrics alone are not trustworthy enough for competitive rankings.

## Suggested GitHub issue sequence
1. Establish app shell and design tokens.
2. Implement timer, typing input, difficulty, and scoring.
3. Add result, insights, and retry experience.
4. Add Google sign-in and Supabase result persistence/RLS.
5. Add personal progress history and summaries.
6. Finish accessibility, responsive behavior, themes, and Netlify deployment documentation.
