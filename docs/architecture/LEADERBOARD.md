# Issue #6 leaderboard

## Player flow

Anyone can browse public rankings, filter by Easy, Medium, Hard, Desktop, or Mobile, and page through ten scores at a time. Rankings sort by unrounded net WPM descending, then accuracy descending, then publication time and ID ascending. Rank is relative to the selected filters. The device label is captured from the browser's primary pointer (coarse is Mobile) and is advisory. The design's Custom filter and sample rows represent reference data. The app supports the three bundled difficulty pools.

A Google-authenticated player opts in on Leaderboard by choosing a 3–24 character pseudonym. Names need not be unique. The player prepares a ranked run before typing and explicitly publishes after completion. A failed or expired ranked attempt leaves the displayed personal score available. The normal private save path still applies. Changing the public name updates previous eligible entries. Opting out withdraws all previously published entries and invalidates outstanding tokens. Rejoining starts fresh. Google account identifiers and emails are kept out of the read model.

## Trust boundaries

The browser uses the Supabase publishable key to query the invoker-security `leaderboard_scores` view. Column grants and RLS on the underlying table allow only the rank projection and visible rows. Reports, moderation state, tokens, account IDs, and personal results are outside that projection. Private history still uses its existing owner-scoped policies.

The `leaderboard` Edge Function independently verifies Supabase access tokens with Auth and requires Google's provider and linked identity. It takes user identity from the verified account. It alone uses the server-only service-role credential to call the ranked write RPCs. Gateway JWT verification is disabled for this function because it performs its own authentication. Keep service credentials out of frontend environment variables and bundles.

- **Issue:** The server checks opt-in and the canonical bundled passage, then issues a random, five-minute, owner-bound token associated with the passage, duration, difficulty, and device.
- **Submit:** The function accepts at most 350,000 bytes and 1,200 timestamped input edits. It checks the token's owner, age, and configuration. It replays monotonic edits through the normal input rules, timer, and scorer, and requires a valid finish. The database consumes the token and inserts the score in one transaction. A successful submission cannot be replayed. Raw input and telemetry are processed in memory and aren't stored.
- **Residual risk:** Server recomputation detects malformed and replayed submissions, but it cannot prove that a browser event stream is genuine. A modified client can send plausible fabricated keystrokes, timings, or device labels. The request, schema, event, and token bounds are integrity controls. There are no per-user quotas or rate limits.

## Reporting and moderation

Google-authenticated users can report a public score once per entry. Self-reports are rejected. Two distinct unresolved reporters temporarily hide the score pending review. A per-entry lock serializes reports and moderation. The unique report key keeps duplicate reports from contributing to the threshold, including across review rounds.

Provision moderators as a trusted database operator by adding their Auth UUID to `ranked_moderators`. Review entries in the authorized database console using `ranked_entries.visibility = 'reported'` and the associated `ranked_reports`. A moderator can call the same authenticated function with a body such as:

```json
{"action":"moderate","entry":"<entry UUID>","decision":"restore","reason":"Reviewed the reported score"}
```

Supported decisions are `hide`, `restore`, and `remove`. The function verifies Google authentication; the RPC checks membership and writes an audit record with the actor, entry, prior visibility, decision, reason, and timestamp in the same transaction. Restore clears prior reports from the active threshold without deleting them or allowing duplicate reports. Removed and withdrawn entries cannot be restored.

## Verification and rollout

Apply the migration before deploying the Edge Function from the repository root, and deploy the frontend after both are in place. Supabase provides the function's `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` runtime settings. Use the same bundled passage version for the frontend and function.

Run `supabase/verification/leaderboard_rls.sql` and the existing `test_results_rls.sql` on an approved development database. They use synthetic records and roll back. Separately verify Google authentication, real public reads, ranked submission, concurrent duplicate/replay behavior, and reporting in an approved environment. Browser checks cover the approved desktop/mobile frames, keyboard flow, and both themes.
