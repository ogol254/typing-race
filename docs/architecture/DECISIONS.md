# Architecture decision records

## ADR-001: Netlify client app with Supabase Auth and Postgres

**Status:** Accepted for MVP
**Date:** 2026-12-08

### Context
The repository is an empty starter. The product needs a responsive typing loop, optional Google sign-in, private progress history, and guest mode. The owner selected Netlify for deployment and Supabase for authentication and database. Reference screenshots also show public leaderboard and test insights.

### Decision
Use a TypeScript client app (recommended React + Vite) deployed to Netlify, Supabase Auth with Google provider, and a Postgres `public.test_results` table protected by RLS. If email-based sign-in is enabled, Supabase Auth handles its authentication emails; no separate transactional email service is in scope. Keep scoring pure and client-side for personal history. Store theme preference locally. Include pacing and missed-key insights; defer the global leaderboard.

### Consequences
- Netlify hosts the app; Supabase owns identity and history.
- Guest practice and scoring work without an account or database connection.
- Cloud history requires Supabase project setup, RLS policies, and Google OAuth redirect configuration.
- Client-generated scores support personal tracking but are not trusted competitive rankings.
- The dark navy/purple visual direction and result insights follow the provided inspiration without requiring an exact clone.

### Revisit when
The app adds a public leaderboard, user-generated passages, server-verified scores, social features, email notifications beyond authentication, or retention/deletion requirements.
