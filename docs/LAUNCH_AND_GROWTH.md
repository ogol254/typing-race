# Typing Race launch and growth plan

**Target:** 300 distinct players completing at least one race in February 2027, measured in Africa/Nairobi time.  
**Status:** Planning draft; live racing, analytics, and a public preview are not ready yet.

## Growth loop

1. A visitor lands on a fast, accessible practice page and can begin a solo run without an account.
2. The player sees a useful result, then retries or starts a live race.
3. A room-code flow gives players a reason to invite another person; quick match gives returning visitors an immediate next race.
4. Sign-in retains progress and supports deduplicated cross-device player counts.

## Release sequence

### December 2026 — Finish and validate

- Complete live rooms, quick match, shared-device rounds, and account-specific practice recommendations.
- Add server-confirmed race-completion and return-play events with test/bot exclusion.
- Use a small QA cohort to verify Google sign-in, room membership, RLS, disconnect recovery, and mobile keyboard behavior.
- Open an externally accessible preview for invited testers. The current Netlify project is team-SSO restricted, so choose an access policy before inviting people outside the team.
- Recruit a small opt-in test group through direct, personal invitations after the preview is usable. Suggested cohort size: 20–30 players; this is a planning target, not current usage data.

### January 2027 — Soft launch and learn

- Publish only after core completion, result saving, room join, and measurement are verified.
- Share the product in typing-practice communities, student clubs, educator groups, and maker communities. Start with a small set of relevant communities and follow their posting rules.
- Ask players one short question after a completed session: what made them continue or stop? Use feedback to prioritize onboarding, passage quality, and race stability.
- Review the funnel weekly: landing visits → test starts → race completions → seven-day return. Diagnose the largest drop before adding new acquisition channels.

### February 2027 — Reach and retain

- Keep the product free and the core solo test usable without sign-in.
- Re-share only the best-performing message and invitation path; encourage room-code invites after a completed race.
- Review the unique-player count every day and return rate weekly. Fix completion or join failures before increasing promotion.
- Track cumulative February completers as an operational pace check: 50 by Feb 7, 125 by Feb 14, 215 by Feb 21, and 300 by Feb 28. These are planning thresholds, not forecasts.

## Measurement

- **Primary:** distinct `player_id` values with a server-confirmed race completion during the February Nairobi calendar month.
- **Completion:** completed races divided by started races.
- **Return play:** players with a second completed race on a later day within seven days of their first.
- **Deduplication:** authenticated account identity across devices; random first-party installation ID for guests and shared-device participants. Report guest totals separately because they are only deduplicated per browser installation.
- **Exclusions:** internal/staging tests use server-controlled environment markers; bots are excluded only from server-validated sessions. Never trust a client-supplied `is_test` flag.
- **Privacy:** do not transmit raw typing, email, or shared-device player names as analytics fields. Apply a documented retention period before collecting production events.

## Draft launch copy

**Short:** A quick typing practice you can start in seconds. Take a solo test, compare progress, or race friends when live rooms are ready.

**Community post:** We’re building Typing Race, a lightweight place to practice short typing tests and see how your pace changes over time. The solo test works without an account; saved history uses Google sign-in. We’re looking for a small group to try the live race flow and tell us where it feels slow or confusing. *(Publish only after the public preview and live rooms are verified.)*

## Authorization boundaries

- Internal code changes and QA verification are covered by this task.
- A public production release, changing Netlify access controls, paid promotion, and posting or messaging outside the project need approval for the specific proposed action.
- No paid acquisition budget is assumed. If organic channels do not produce sufficient completion volume, propose a concrete budget and expected reach before spending.

## Current blockers

- QA is active, but its database schema is empty. The Supabase migration operation is gated by an approval this run cannot obtain; no migration has been applied.
- The team-SSO access rule prevents invited public testers from opening the current preview.
- There is no race-completion baseline yet. Do not claim a player count until instrumentation is live and verified.
