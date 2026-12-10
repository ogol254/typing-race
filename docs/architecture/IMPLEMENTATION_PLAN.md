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
- Issue #6 derives pacing intervals and missed keys from bounded in-memory edits and renders accessible text equivalents.
- Cover timing, corrections, WPM/accuracy formulas, zero-input behavior, and end conditions with focused tests.

**Done when:** a guest can complete and retry a test, inspect scores and insights, and results match the scoring specification.

## Stage 2 — Identity and persistence
- Configure Supabase Auth with Google provider only and redirect URLs for localhost, Netlify production, and deploy previews.
- Create a versioned Supabase migration for `test_results`, constraints, indexes, required grants, and RLS policies.
- Implement per-user Postgres repository and restrictive RLS.
- Show saving/saved/error states. Preserve the completed guest summary across same-tab Google sign-in without retaining raw input, and let the user choose whether to save it.

**Done when:** signed-in results survive reload; guest mode remains functional; cross-user access is denied by RLS.

## Stage 3 — Progress and polish
- Add progress summaries and recent-session trend with accessible text alternative.
- Verify mobile layout, keyboard interaction, and error/empty states across the completed MVP.
- Document Netlify environment variables, preview URL redirects, Supabase setup, and production build steps.
- Verify production build and deployment configuration.

**Done when:** MVP acceptance criteria in `docs/product/REQUIREMENTS.md` are satisfied.

## Stage 4 — Issue #6 design and leaderboard
Refresh both themes against the approved Pen frames. Ship real public read filters and paging, opt-in pseudonyms, server token issuance and score recomputation, deduplicated reports, and audited moderation. Verify the migration and function in an approved environment before rollout. See [Issue #6 leaderboard](LEADERBOARD.md).

## Stage 5 — Multiplayer and adaptive practice (expanded scope)
- Add live races with both quick match and room-code entry, authenticated room membership, and progress shared across devices.
- Add shared-device turn-taking with separate player names and distinct local results.
- Suggest practice difficulty and an accuracy/speed/complexity focus from signed-in players' recent saved results. Keep player choice and competitive scoring unchanged.
- Measure unique monthly players, race completion, and return play. Define identity deduplication, test/bot exclusion, and retention before enabling production analytics.

**Done when:** cross-device race progress updates for each participant, shared-device rounds retain separate results per player, practice suggestions are deterministic, and analytics can report deduplicated monthly race completers without counting tests or bots.

## Suggested GitHub issue sequence
1. Establish app shell and design tokens.
2. Implement timer, typing input, difficulty, and scoring.
3. Add result, insights, and retry experience.
4. Add Google sign-in and Supabase result persistence/RLS.
5. Add personal progress history and summaries.
6. Finish accessibility, responsive behavior, themes, and Netlify deployment documentation.
