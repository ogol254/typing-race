# Architecture

## Decision summary
The repository has no existing application code or framework constraints. For MVP, use a client-rendered TypeScript web app (recommended: React + Vite) deployed on Netlify, with Supabase Auth for Google sign-in and Supabase Postgres for private result history. Use Supabase Auth email delivery only if email authentication is enabled. Keep the test usable in the browser without Supabase connectivity.

## Context and boundaries
The browser owns the interactive test loop and local theme preference. Supabase Auth establishes identity; Postgres persists user-owned result rows. No privileged application server is required for MVP if all database access is protected by RLS. Public passage content ships with the app.

```mermaid
flowchart LR
  U[User] --> UI[Web client: Test, Results, Progress]
  UI --> TE[Test engine and scoring]
  UI --> AUTH[Supabase Auth\nGoogle provider / optional email]
  AUTH --> ID[Supabase session / user UUID]
  UI --> DB[Supabase Postgres\npublic.test_results]
  DB --> RULES[Row Level Security\nowner user_id only]
  TE --> RESULT[Guest result in memory]
  TE --> DB
  UI --> PREF[Local theme preference]
```

## Component responsibilities
- **Presentation:** routes/views, controls, accessible status, theme tokens.
- **Test engine:** ready → running → completed state machine; timing based on monotonic clock; immutable final result.
- **Scoring:** pure calculation from passage, input, and elapsed time; no UI or Supabase imports.
- **Auth adapter:** observe Supabase session, sign in with Google (and email if configured), sign out, return normalized user and errors.
- **Result repository:** save/query current user's Postgres rows through Supabase client; expose pending/saved/error states. Guest runs remain in memory.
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

## Hosting and configuration
Deploy the frontend to Netlify. Configure the production site URL and deploy-preview URLs in Supabase Auth redirect allowlists and Google OAuth settings. Set the Supabase project URL and publishable key as Netlify environment variables. These values are intended for browser use; never ship a Supabase service-role/secret key to the client. If email sign-in is enabled, configure auth email templates and sender behavior in Supabase Auth; no separate email provider is planned for MVP.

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
