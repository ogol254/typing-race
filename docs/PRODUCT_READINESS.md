# Typing Race readiness and player baseline

**Checked:** 10 December 2026 (Africa/Nairobi)  
**Initiative:** ROA-4 — modernize the product and reach 300 monthly players by February 2027

## Current product status

The current `main` code includes the Pen-based visual refresh, solo typing engine, Google OAuth integration code, private saved results and progress, and the opt-in leaderboard. These are present in source; live Google Auth and database behavior have not been re-verified in this audit.

ROA-4 gaps identified in source are live online rooms, quick match, room-code join, shared-device turn-taking, and product analytics for completed races and return play. A per-account practice recommendation has been started from the five most recent saved runs; it is coaching only and does not change competitive scoring.

## Environment and access findings

- Repository: `ogol254/typing-race`; audit branch is `roa-4-modernize-typing-race`, cut from latest `origin/main` (commit `9d562fa`).
- Netlify project: `typing-race-k5rf`; Netlify reports its current production deployment is ready. Project access controls require team SSO for all projects. The supplied deploy-preview URL returned HTTP 401, so it is not a public review link.
- Supabase has `roamolio-qa` and `roamolio-production-auth` projects. QA was restored and now reports `ACTIVE_HEALTHY`; it has no tables or migrations. The production project remains inactive. The migration tool requires an approval that this run cannot obtain under the current approval policy, so no schema change has been applied.

## Baseline

**Unique monthly race completers: not measured.** This must not be reported as zero. The current app has no product-level `race_completed` event, and edge request counts cannot prove that a distinct player completed a race. The supplied preview is also team-SSO restricted.

## Measurement definition

- Count a player once per Africa/Nairobi calendar month after at least one completed race.
- Use a signed-in account identifier for cross-device deduplication. For guest/shared-device play, use a random first-party installation identifier and report the count as device-level; it can overcount a person who plays on multiple devices.
- Exclude internal test activity using a server-controlled environment/test marker. Do not trust a client boolean to identify bots or tests.
- Track completion and return play from server-confirmed completion records. Do not send raw passage input, email, or names to analytics.

## Launch dependencies

1. Obtain an authorized route to apply reviewed migrations to QA, then verify its Auth provider, Realtime private-channel settings, and RLS before using it for live races.
2. Choose a public preview/review access policy; current Netlify SSO blocks public play-testing.
3. Add race completion and return-play analytics, then capture a baseline before launch activity.
4. Prepare launch materials and channel-specific acquisition actions. External outreach, production publication, and paid spend require concrete review/authorization before execution.
