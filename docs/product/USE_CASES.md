# Use cases

## Actors
- **Guest learner:** practices without an account; current result is available for the current session only.
- **Signed-in learner:** authenticates with Google, saves runs to a private history, and reviews progress.
- **Supabase services:** authenticate users and store/read owner-scoped result rows.

## UC-01 — Complete a guest typing test
**Goal:** Take a timed test and understand the result without account setup.

**Preconditions:** App is available; user may be signed out.

**Main flow:**
1. User opens Test and sees the default Medium difficulty and 30-second duration.
2. User optionally chooses Easy/Medium/Hard and a 15/30/60-second duration.
3. User focuses the passage input and types; the first accepted character starts the timer.
4. The app updates time remaining, WPM, accuracy, and per-character feedback.
5. The timer expires or the passage is completed; the app freezes the run and calculates final metrics.
6. The app shows net WPM, gross WPM, accuracy, elapsed time, correct/incorrect counts, pacing, and missed-key insight where available.
7. User selects Try again to receive a fresh passage with the same settings, or visits Progress/signs in.

**Alternates and errors:**
- If the user types nothing, time does not start and no result is saved.
- If the user corrects text before completion, counts and score reflect the current committed input, not abandoned keystrokes.
- If the user reloads before sign-in/save, the guest result may be lost; the UI must say guest results are not retained across sessions.
- If the passage finishes before the countdown, the run completes with actual elapsed time.

**Postconditions:** A result is visible in memory. No cloud record is created for a guest.

## UC-02 — Sign in and save a completed run
**Goal:** Retain a test result in a personal account.

**Preconditions:** User has completed a run; Google provider is configured.

**Main flow:**
1. User selects Sign in with Google or Sign in to save from the result view.
2. Supabase Auth completes Google sign-in and returns an authenticated user UUID.
3. The app keeps the guest result visible while auth state changes.
4. The app saves a validated result as a user-owned row in `public.test_results`.
5. The app confirms saved status only after Supabase confirms the insert.

**Alternates and errors:**
- User cancels Google sign-in: return to result with no loss of score and no save claim.
- Auth unavailable: preserve result and offer retry.
- Database insert fails: show a clear error and Retry save action; do not duplicate rows on retry.
- Session expires: request sign-in again and retain the current view state where possible.

**Postconditions:** A successful save appears in that user's history after reload. Other users cannot read it.

## UC-03 — Review personal progress
**Goal:** Understand whether typing speed and accuracy are improving.

**Preconditions:** User is signed in.

**Main flow:**
1. User opens Progress.
2. The app loads the signed-in user's latest result history only.
3. The app shows test count, best and average net WPM, latest accuracy, chronological trend, and session details.
4. User selects a session to review its scores and insights or starts another test.

**Alternates and errors:**
- No saved runs: show an empty state and Back to Test action.
- Network failure: retain any already loaded data and offer Retry.
- Invalid legacy record: skip it safely or show a recoverable message; never render malformed values as scores.

**Postconditions:** No records outside the current user's scope are requested or displayed.

## UC-04 — Change appearance
**Goal:** Use a comfortable theme across sessions.

**Main flow:** User chooses Light, Dark, or System; the app applies it immediately and persists an explicit choice locally.

**Postconditions:** Theme remains consistent after navigation/reload. System mode follows the OS preference.

## UC-05 — Inspect typing weaknesses
**Goal:** Identify pace variation and commonly mistyped keys after a run.

**Preconditions:** At least one test has enough input to produce samples.

**Main flow:** The result view shows a pacing chart across the run and a most-missed-key summary; a text equivalent makes the same information available without chart/color perception.

**Postconditions:** Insights are derived from the completed run and do not require separate user identity data.

## UC-06 — Compare on a global leaderboard
1. A guest or signed-in user opens Leaderboard and can filter and page through live scores.
2. A player signs in with Google, opts in with a pseudonym, and prepares a ranked run.
3. After completion, the player explicitly publishes. The service replays the bound telemetry and consumes the token atomically with score creation.
4. An authenticated player can report a score. A second distinct report hides it pending authorized, audited review.
5. A player can opt out to withdraw public entries and revoke unused rank tokens. Personal history remains private.

## UC-07 — Race online
**Goal:** Race people on separate devices and see all competitors' progress together.

**Preconditions:** User is signed in with Google and the race service is available.

**Main flow:** Player chooses Quick match or creates/joins a room by code. The race fixes one passage, duration, and difficulty for all members. Each client shares bounded progress updates over an authenticated private room channel; the race screen shows every connected competitor. The service records one completion per player and room.

**Alternates and errors:** A disconnected player is marked offline and may rejoin the active room. An invalid or expired code shows a recovery path. Guests can continue solo practice and use shared-device mode. Client progress is display state and cannot publish a ranked leaderboard score.

**Postconditions:** Every finisher sees the race result; saved personal results remain owner-scoped.

## UC-08 — Take turns on one device
**Goal:** Let several people race the same passage in sequence and compare distinct results.

**Main flow:** A player starts a shared-device session, adds at least two player names, and selects common settings. Each player takes a turn on the same device. The app shows a handoff screen between players and keeps one immutable result per participant. The session summary compares results by name.

**Privacy:** Shared-device names and run results remain local unless a participant explicitly signs in and saves a personal result. The app does not attach multiple people's results to whichever account happens to be signed in.
