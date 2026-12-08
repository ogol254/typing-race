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

### Identity and history
- **FR-08:** Permit test use while signed out.
- **FR-09:** Support Google sign-in and sign-out; show the current account and an actionable auth error.
- **FR-10:** Save completed results for authenticated users, with idempotent retry behavior for transient failures.
- **FR-11:** Read only the current user's results and show progress summaries and a recent-results trend.
- **FR-12:** Explain that sign-in is needed to retain results when a guest completes a test; keep the guest result visible during sign-in.

### Preferences
- **FR-13:** Support light, dark, and system theme. Default to system and store explicit choice locally.
- **FR-14:** Preserve the chosen theme through reload and avoid a flash of the wrong theme where practical.

## Scoring definitions (MVP)
Use `performance.now()` for elapsed duration and clamp elapsed seconds to the selected test duration. Let `N` be the number of committed input characters, `C` correct characters, and `I` incorrect characters. A character is correct only if it matches the passage at that position; corrections update the current counts.

- **Gross WPM:** `N / 5 / elapsedMinutes`.
- **Accuracy:** `C / N * 100`, or 100% when `N = 0`.
- **Net WPM:** `max(0, grossWPM - I / 5 / elapsedMinutes)`.
- Round displayed WPM to the nearest integer and accuracy to one decimal place. Preserve unrounded numeric values in saved result records where practical.
- Define elapsed time as actual active duration, excluding pre-start time. A zero-length run is not saveable.

The scoring utility is the single source of truth for live and final figures. Product owner approval of this convention is a release decision.

## Quality requirements
- **NFR-01 Performance:** Initial app shell should remain lightweight; test input feedback should feel immediate and avoid unnecessary network work.
- **NFR-02 Accessibility:** Meet WCAG 2.2 AA intent for contrast, keyboard operation, focus visibility, labels, and non-color status cues. Screen reader users can understand progress and result metrics.
- **NFR-03 Responsive:** Support narrow mobile screens through desktop widths; no horizontal overflow in the test flow.
- **NFR-04 Privacy:** Collect only identity needed for account ownership and test history. Do not expose one user's records to another.
- **NFR-05 Resilience:** A Firebase outage does not prevent guest practice or erase the current result.
- **NFR-06 Correctness:** Scoring and timer transitions are deterministic and covered by focused unit tests during implementation.
- **NFR-07 Maintainability:** Keep test engine, scoring, auth, and persistence boundaries separable.

## Acceptance criteria
1. Given a visitor on the home/test screen, when they choose a duration and type, the clock starts on the first character and ends at the configured duration.
2. Given correct and incorrect entries, live and final metrics use the definitions above and corrections update counts.
3. Given a completed guest test, the visitor can inspect all scores and retry without signing in.
4. Given a completed signed-in test, it is persisted and appears in history after reload.
5. Given a signed-in user, they can view their own summary/trend; database rules reject cross-user reads and writes.
6. Given auth or save failure, the app explains what happened and offers recovery while retaining the result in the current view.
7. Given theme changes, the chosen appearance applies immediately and persists through reload.
8. Given keyboard-only use, a visitor can choose duration, complete the test, reach results, and activate retry.
