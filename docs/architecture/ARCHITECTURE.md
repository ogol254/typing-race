# Architecture

## Decision summary
Use a client-rendered TypeScript web app deployed on Netlify, with Supabase Auth restricted to Google sign-in and Supabase Postgres for private result history. Keep the test usable in the browser without Supabase connectivity.

## Context and boundaries
The browser owns the interactive test loop and local theme preference. Supabase Auth establishes identity; Postgres persists user-owned result rows. Browser access to personal history and public ranking rows is restricted by RLS. Ranked writes go through a privileged Supabase Edge Function. Public passage content ships with the app.

```mermaid
flowchart LR
  U[User] --> UI[Web client: Test, Results, Progress]
  UI --> TE[Test engine and scoring]
  UI --> AUTH[Supabase Auth\nGoogle provider only]
  AUTH --> ID[Supabase session / user UUID]
  UI --> DB[Supabase Postgres\npublic.test_results]
  DB --> RULES[Row Level Security\nowner user_id only]
  TE --> RESULT[Guest result in memory]
  TE --> DB
  UI --> PREF[Local theme preference]
  UI --> RANK[Leaderboard Edge Function]
  RANK --> PUBLIC[Ranked data and audit]
  UI --> PUBLIC
```

## Component responsibilities
- **Presentation:** routes/views, controls, accessible status, theme tokens.
- **Test engine:** ready → running → completed state machine; timing based on monotonic clock; immutable final result.
- **Scoring:** pure calculation from passage, input, and elapsed time; no UI or Supabase imports.
- **Auth adapter:** use the official `@supabase/supabase-js` client to manage Google OAuth redirects/session lifecycle and return normalized user and errors; this avoids hand-rolling token handling.
- **Result repository:** save/query current user's Postgres rows through Supabase client; expose pending/saved/error states. Guest runs stay local. A completed guest result can be restored in the same tab after Google sign-in from session storage containing only scores and result metadata, never raw input or account identity. Saving that result is explicit.
- **Progress selectors:** calculate totals, best/average net WPM, latest accuracy and chronological series from loaded records.

## State flow
```mermaid
stateDiagram-v2
  [*] --> Ready
  Ready --> Running: first accepted input
  Running --> Running: input edit / tick
  Running --> Completed: time expires or passage completes
  Completed --> Ready: retry with new passage
  Completed --> Saving: signed-in save
  Saving --> Saved: write succeeds
  Saving --> SaveError: write fails
  SaveError --> Saving: retry save
```

## Data flow
1. Select duration and passage; no timer starts yet.
2. First input captures a monotonic start timestamp and enters running state.
3. Input changes update character feedback and derive live metrics from the same pure scorer used at completion.
4. Completion freezes input and elapsed time. A deadline takes precedence over input arriving at or after it. A passage finishes when committed input reaches its length, including any mistakes. The readonly and runtime-frozen result contains the passage ID, difficulty, selected duration, actual elapsed milliseconds, and unrounded scores and counts. Raw input stays in the view state for feedback and is excluded from the result.
5. If authenticated, persist the result with owner UID. If guest, keep the result visible and offer sign-in to save.
6. Progress reads only the current user's RLS-protected rows and derives summaries locally for MVP.

## Ranked submissions
Issue #6 adds a separate opt-in public projection, Google-authenticated Edge Function, and service-only transaction RPCs for publishing, reports, and moderation. See [Issue #6 leaderboard](LEADERBOARD.md) for the authorization model, integrity limits, and rollout checks.

## Hosting and configuration
Deploy the frontend to Netlify. Configure the production site URL and deploy-preview URLs in each Supabase Auth redirect allowlist and Google OAuth settings. Set `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` in every Netlify build context, using the production Supabase project for production and a separate non-production project for development and deploy previews. These values are intended for browser use; never ship a Supabase service-role/secret key to the client.

## Failure behavior
- Auth unavailable: guest test remains available; show sign-in feedback.
- Supabase unavailable: retain displayed result in memory and offer save retry; do not falsely show saved.
- Empty history: render a useful empty state.
- Malformed stored record: skip or surface a recoverable error; validate at read boundary.
- Background tab/sleep: compute elapsed time from monotonic timestamps on resume; do not depend on decrementing a counter for truth.

## Alternatives considered
- **Local storage only:** simpler, but does not provide cross-device history and account-linked progress.
- **Custom backend:** adds deployment, secret management, and API maintenance without an MVP need. Revisit if server-side ranking validation or exports are requested.
- **Firebase:** a viable alternative; Supabase was selected by the product owner for hosted authentication and relational history.
