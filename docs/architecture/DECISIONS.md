# Architecture decision records

## ADR-001: Netlify client app with Supabase Auth and Postgres

**Status:** Accepted for MVP
**Date:** 2026-12-08

### Context
The repository is an empty starter. The product needs a responsive typing loop, optional Google sign-in, private progress history, and guest mode. The owner selected Netlify for deployment and Supabase for authentication and database. Reference screenshots also show public leaderboard and test insights.

### Decision
Use a TypeScript client app deployed to Netlify, Supabase Auth with Google as the only provider, and a Postgres `public.test_results` table protected by RLS. Keep scoring pure and client-side for personal history. Store theme preference locally. Include pacing and missed-key insights. ADR-002 supersedes the original leaderboard deferral.

### Consequences
- Netlify hosts the app; Supabase owns identity and history.
- Guest practice and scoring work without an account or database connection.
- Cloud history requires Supabase project setup, RLS policies, and Google OAuth redirect configuration.
- Client-generated scores support personal tracking but are not trusted competitive rankings.
- The owner-approved Pen frames supersede the initial visual inspiration.

### Revisit when
The app adds user-generated passages, social features, email notifications beyond authentication, or retention/deletion requirements.

## ADR-002 — Opt-in public rankings
Issue #6 adds a public projection of separately verified runs. Private scores remain owner-scoped. The Edge Function computes ranked scores from bounded edits against the canonical passage and publishes via a transaction that consumes a one-use token. This provides integrity checks while leaving residual client forgery risk. See [Issue #6 leaderboard](LEADERBOARD.md).
