# Product requirements: Typing Race

**Status:** Draft for MVP implementation
**Product:** Typing Race (`ogol254/typing-race`)

## Summary
Typing Race is a simple web app for practicing typing and seeing measurable improvement. A visitor can start a short timed passage, type in a focused test area, and see words per minute (WPM), accuracy, and elapsed time. Google sign-in lets a person save results and review progress across sessions. Light and dark themes are available.

## Problem
People who want to improve typing speed need a quick practice loop and a credible way to compare sessions. A test without clear scoring or saved history makes improvement hard to see.

## Goals
1. Start a test quickly with minimal setup.
2. Give understandable, repeatable WPM and accuracy scores.
3. Offer a clear retry path after each run.
4. Let signed-in users save and review their own history and progress.
5. Provide comfortable light and dark appearances across screen sizes.

## Non-goals for MVP
Multiplayer racing, public leaderboards, friends/following, custom passage authoring, lessons, gamification, billing, mobile-native apps, and AI-generated content.

## Users and primary journey
A casual learner arrives, chooses a duration, starts typing a displayed passage, finishes or reaches the time limit, reviews the result, then retries or signs in to retain it. A returning signed-in learner opens progress and compares recent sessions.

## Requirements
- Tests offer 15, 30, and 60 second durations, with 30 seconds as the default.
- The test begins on the first valid typed character, not on page load.
- A countdown is visible while a test is active. The test ends when time expires or the passage is completed.
- The active passage provides character-level feedback for correct, incorrect, and pending text. The input remains keyboard accessible.
- The result view shows duration, gross WPM, net WPM, accuracy, correct characters, and incorrect characters.
- Results offer **Try again** and a clear route back to progress/home.
- Signed-out users can practice and see the current result. Prompt them to sign in to save it; do not block practice.
- Google sign-in/out uses Firebase Authentication. Auth state is visible and recoverable after refresh.
- Signed-in results are saved to Firestore and scoped to the authenticated owner.
- Progress shows total tests, best net WPM, average net WPM, latest accuracy, and a chronological trend of recent results. Empty history offers a start-test action.
- Theme can be set to light, dark, or system; the selected preference persists locally. Honor system preference by default.
- Handle network/save failures without losing the displayed result; allow retrying the save.

## Success measures
- A first-time visitor can begin a test without creating an account.
- A completed run always produces deterministic scores from captured input and elapsed time.
- A signed-in user's saved results reappear on the progress screen after reload.
- A user can find the retry action immediately from the result screen.
- No user can read or write another user's result records.

## MVP release criteria
The acceptance criteria in `REQUIREMENTS.md` are met; keyboard-only test completion works; theme choice survives reload; auth and data errors have visible recovery paths; and deployment configuration documents Firebase setup. Product owner should review scoring conventions before release.

## Assumptions and open decisions
- No screenshot was available in the repository or task attachments. The design baseline in `docs/design/UX.md` is a clean, restrained typing-test interface, not a pixel recreation.
- Initial prompt passages are bundled, curated text; no backend prompt service is needed.
- Firebase Hosting or another static host can serve the client app. Select hosting at implementation time.
- Confirm locale and passage language before adding additional languages; MVP uses English passages.
- Product owner may later choose whether to expose gross WPM prominently or only net WPM. MVP stores and shows both with net WPM emphasized.
