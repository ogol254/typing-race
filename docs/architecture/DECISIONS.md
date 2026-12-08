# Architecture decision records

## ADR-001: Client-side test loop with Firebase identity and history

**Status:** Proposed for MVP
**Date:** 2026-12-08

### Context
The repository is an empty starter, and the product needs a fast interactive typing loop, optional Google sign-in, and private progress history. The product should remain usable for guests.

### Decision
Recommend a TypeScript client app, Firebase Authentication with Google provider, and Cloud Firestore under `users/{uid}/results`. Keep scoring pure and client-side for MVP. Enforce per-user access in Firestore rules. Store theme preference locally.

### Consequences
- Minimal backend operations and a quick path to MVP.
- Guest practice and scoring work without an account.
- Cloud history requires Firebase project configuration and rule deployment.
- Client-generated results are suitable for personal progress, not trusted competition rankings.
- If scale or analytics require aggregate queries, revisit the storage/query strategy.

### Revisit when
The app adds leaderboards, user-generated passages, server-verified scores, social features, or retention/deletion requirements.
