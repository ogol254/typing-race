# Data model and privacy

## Supabase Postgres table
`public.test_results` stores one completed test per row. Enable RLS on this exposed table and grant only the operations the application needs. Keep private implementation tables out of exposed schemas unless required.

| Field | Type | Meaning |
|---|---|---|
| `id` | UUID | Primary key generated once per result for idempotent save retry |
| `user_id` | UUID | Owner, references `auth.users(id)`; default to `auth.uid()` |
| `created_at` | timestamptz | Server-generated save time |
| `schema_version` | integer | Starts at `1`; allows future migration |
| `difficulty` | text/enum | `easy`, `medium`, or `hard` |
| `duration_seconds` | integer | Selected duration (15, 30, or 60) |
| `elapsed_ms` | integer | Actual active time, bounded by selected duration |
| `gross_wpm` | numeric | Unrounded gross WPM |
| `net_wpm` | numeric | Unrounded net WPM |
| `accuracy` | numeric | Percentage from 0 to 100 |
| `correct_chars` | integer | Correct committed characters |
| `incorrect_chars` | integer | Incorrect committed characters |
| `passage_id` | text | Identifier of bundled passage |
| `pace_samples` | JSONB (optional) | Small bounded sequence of elapsed-time/WPM samples for pacing insight |
| `missed_keys` | JSONB (optional) | Aggregated key counts only; never raw input text |

Constrain values in Postgres (allowed duration/difficulty, nonnegative counts and scores, accuracy range, bounded sample count). Add an index for `(user_id, created_at desc)` to support personal history. Keep sample payloads small; a short interval or fixed number of buckets is sufficient for the chart.

## Validation and authority
Validate in the client for a clear user experience and enforce essential integrity constraints in Postgres. The owner is derived from the authenticated session, not trusted from writable metadata. Score values are appropriate for personal progress, not fraud-proof competition results. The client can tamper with score submissions; a future leaderboard requires server-side validation and abuse controls.

## RLS intent
```sql
alter table public.test_results enable row level security;

create policy "read own results" on public.test_results
  for select to authenticated
  using ((select auth.uid()) = user_id);

create policy "insert own results" on public.test_results
  for insert to authenticated
  with check ((select auth.uid()) = user_id);
```

This is a policy sketch, not a complete migration. Add required grants, constraints, and indexes; verify policies with two different authenticated users. Do not create a broad authenticated policy without an ownership predicate. Use `TO authenticated`, not `auth.role()` checks. No client update/delete policy is needed for immutable MVP results unless those capabilities are added explicitly. Deny any unhandled operations by default.

## Progress queries
Read a bounded page of the current user's rows ordered by `created_at` descending. RLS is the authorization boundary; client-side filters are only query optimization. Calculate MVP summaries from loaded history and paginate if needed. Never query other users' rows for personal progress.

## Email and identity
Supabase Auth owns identity and its user records. The app does not copy email into test result rows. If email login/verification is enabled, Supabase Auth sends the authentication emails; no separate email service is in the MVP architecture. Google sign-in remains the primary requested method.

## Retention and deletion
MVP exposes no account deletion UI. Before launch, decide whether users need result deletion/account deletion and document retention behavior. Do not promise deletion until Auth and Postgres deletion paths are implemented.
