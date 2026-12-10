# Functional and quality requirements

## Functional requirements

### Test
- **FR-01:** Offer 15/30/60 second duration options; default to 30 seconds.
- **FR-02:** Start timing at first input. Show remaining time and current live WPM/accuracy during the run.
- **FR-03:** Render a passage and capture input without allowing paste or autocorrect to corrupt scoring. Provide an accessible input strategy that works with assistive technology and mobile keyboards.
- **FR-04:** Mark each typed character correct/incorrect and keep the next expected position obvious.
- **FR-05:** End at selected duration or passage completion; freeze final input and scores.
- **FR-06:** Display gross WPM, net WPM, accuracy, elapsed time, correct characters, and incorrect characters.
- **FR-07:** Offer retry using a fresh passage and same duration, plus navigation to progress.
- **FR-08:** Offer Easy, Medium, and Hard passage pools; default to Medium. Difficulty does not change scoring formulas.
- **FR-09:** Show a pacing chart over the completed test and a most-missed-key summary when there is enough input, with accessible text equivalents. Insights use current-run edits held in memory. Restored results may have only aggregate scores.

### Identity and history
- **FR-10:** Permit test use while signed out.
- **FR-11:** Support Google sign-in and sign-out through Supabase Auth; show the current account and an actionable auth error.
- **FR-12:** Do not offer email/password, magic-link, or any authentication provider other than Google.
- **FR-13:** Save completed results for authenticated users in Supabase Postgres, with idempotent retry behavior for transient failures.
- **FR-14:** Read only the current user's results using row-level security (RLS) and show progress summaries and a recent-results trend.
- **FR-15:** Explain that sign-in is needed to retain results when a guest completes a test, and keep the current result visible during sign-in.

### Preferences
- **FR-16:** Support light, dark, and system theme. Default to system and store explicit choice locally.
- **FR-17:** Preserve the chosen theme through reload and avoid a flash of the wrong theme where practical.

### Global leaderboard
- **FR-18:** Display real public score rows with difficulty and device filters, pagination, and loading, empty, and retryable error states.
- **FR-19:** Require Google sign-in, an opted-in pseudonym, and explicit publication of a ranked run. Keep private results, email, and raw typing out of public reads.
- **FR-20:** Bind ranked attempts to short-lived, single-use server tokens and recompute scores from bounded telemetry.
- **FR-21:** Deduplicate reports per reporter and entry. Hide entries temporarily after two distinct reports and require authorized, audited moderation for review.
- **FR-22:** For signed-in players with saved results, suggest a practice difficulty and coaching focus from the five most recent runs. The player can still choose another difficulty, and the suggestion must not change competitive scoring or ranked eligibility.

## Scoring definitions (MVP)
Use `performance.now()` for elapsed duration and clamp elapsed seconds to the selected test duration. Let `N` be the number of committed input characters, `C` correct characters, and `I` incorrect characters. A character is correct only if it matches the passage at that position; corrections update the current counts.

- **Gross WPM:** `N / 5 / elapsedMinutes`.
- **Accuracy:** `C / N * 100`, or 100% when `N = 0`.
- **Net WPM:** `max(0, grossWPM - I / 5 / elapsedMinutes)`.
- Round displayed WPM to the nearest integer and accuracy to one decimal place. Preserve unrounded numeric values in saved result records where practical.
- Define elapsed time as actual active duration, excluding pre-start time. Display 0 WPM when elapsed time is zero. A zero-length run is not saveable.

The scoring utility is the single source of truth for live and final figures. Product owner approval of this convention is a release decision.

## Quality requirements
- **NFR-01 Performance:** Initial app shell should remain lightweight; test input feedback should feel immediate and avoid unnecessary network work.
- **NFR-02 Accessibility:** Meet WCAG 2.2 AA intent for contrast, keyboard operation, focus visibility, labels, and non-color status cues. Screen reader users can understand progress and result metrics.
- **NFR-03 Responsive:** Support narrow mobile screens through desktop widths; no horizontal overflow in the test flow.
- **NFR-04 Privacy:** Collect only identity needed for account ownership and test history. Do not expose one user's records to another.
- **NFR-05 Resilience:** A Supabase outage does not prevent guest practice or erase the current result.
- **NFR-06 Correctness:** Scoring and timer transitions are deterministic and covered by focused unit tests during implementation.
- **NFR-07 Maintainability:** Keep test engine, scoring, auth, and persistence boundaries separable.
- **NFR-08 Deployment:** Deploy the frontend to Netlify. Supabase URL and publishable key may be public client variables; service-role/secret keys must never enter client bundles.

## Acceptance criteria
1. Given a visitor on the home/test screen, when they choose a duration and type, the clock starts on the first character and ends at the configured duration.
2. Given correct and incorrect entries, live and final metrics use the definitions above and corrections update counts.
3. Given a completed guest test, the visitor can inspect all six final metrics and the unsaved status. **Try again** clears the frozen result, loads a different passage at the same difficulty and duration, and focuses the typing field.
4. Given a completed signed-in test, it is persisted and appears in history after reload.
5. Given a signed-in user, they can view their own summary/trend; Supabase RLS rejects cross-user reads and writes.
6. Given auth or save failure, the app explains what happened and offers recovery while retaining the result in the current view.
7. Given theme changes, the chosen appearance applies immediately and persists through reload.
8. Given keyboard-only use, a visitor can choose duration and complete the test. Completion from the typing field focuses the result heading, and the next Tab reaches **Try again**.
9. Given a completed run, pacing and missed-key insights are understandable without relying on chart colors or the chart alone.
10. Given a filtered leaderboard, only matching public rows are shown and page controls reflect the returned data.
11. Given a signed-in player without opt-in, a ranked token cannot be issued. An opted-in player can publish one score from a valid token; expired or replayed tokens are rejected.
12. Given a reported score, a duplicate report has no additional effect. A second distinct reporter hides the score. An authorized moderation action changes its state and creates an audit record.
13. Given a signed-in player with saved runs, practice suggests a difficulty and a focus on accuracy, pace, or passage complexity from recent performance; guests keep the neutral Medium default, and ranked scoring stays fixed.
