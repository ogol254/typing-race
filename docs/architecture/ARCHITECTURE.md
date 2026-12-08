# Architecture

## Decision summary
The repository has no existing application code or framework constraints. For MVP, use a client-rendered TypeScript web app (recommended: React + Vite) with Firebase Authentication for Google sign-in and Cloud Firestore for private result history. Keep the test usable in the browser without Firebase connectivity. This recommendation is an initial decision and can be revised before implementation if the owner prefers another stack.

## Context and boundaries
The browser owns the interactive test loop and local theme preference. Firebase Auth establishes identity; Firestore persists per-user result documents. No application server is required for MVP if all privileged operations are avoided and Firestore rules enforce ownership. Public passage content ships with the app.

```mermaid
flowchart LR
  U[User] --> UI[Web client: Test, Results, Progress]
  UI --> TE[Test engine and scoring]
  UI --> AUTH[Firebase Authentication\nGoogle provider]
  AUTH --> ID[Firebase ID token / UID]
  UI --> FS[Cloud Firestore]
  FS --> RULES[Security rules: owner UID only]
  TE --> RESULT[Guest result in memory]
  TE --> FS
  UI --> PREF[Local theme preference]
```

## Component responsibilities
- **Presentation:** routes/views, controls, accessible status, theme tokens.
- **Test engine:** ready → running → completed state machine; timing based on monotonic clock; immutable final result.
- **Scoring:** pure calculation from passage, input, and elapsed time; no UI or Firebase imports.
- **Auth adapter:** observe session, sign in with Google, sign out, return normalized user and errors.
- **Result repository:** save and query current user's records; expose pending/saved/error states. Guest runs remain in memory.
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
4. Completion freezes input and elapsed time; show results immediately.
5. If authenticated, persist the result with owner UID. If guest, keep the result visible and offer sign-in to save.
6. Progress reads only the current user's records and derives summaries locally for MVP.

## Hosting and configuration
Use environment-specific Firebase client config through the build system. Client configuration is not a secret, but authorization must rely on Firebase Auth and Firestore rules, not hidden UI. Never ship Admin SDK credentials or service-account JSON to a browser. Document allowed origins and Google OAuth setup in deployment notes when hosting is selected.

## Failure behavior
- Auth unavailable: guest test remains available; show sign-in feedback.
- Firestore unavailable: retain displayed result in memory and offer save retry; do not falsely show saved.
- Empty history: render a useful empty state.
- Malformed stored record: skip or surface a recoverable error; validate at read boundary.
- Background tab/sleep: compute elapsed time from monotonic timestamps on resume; do not depend on decrementing a counter for truth.

## Alternatives considered
- **Local storage only:** simpler, but does not provide cross-device history and account-linked progress.
- **Custom backend:** adds deployment, secret management, and API maintenance without an MVP need. Revisit if server-side features, exports, or richer analytics are requested.
- **Supabase:** viable alternative, especially for relational analytics; Firebase is chosen here for a direct Google-auth and document-storage MVP path.
