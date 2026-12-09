# Issue 1 CI pilot

The ordinary **Issue 1 local CI** check installs locked dependencies on Node 22 and runs typechecking, application tests, Node evidence tests, and the production build. It then installs Playwright Chromium and its system dependencies and runs the required responsive check. Playwright serves the built `dist` with Vite preview at `127.0.0.1:4179`. In both Test and Progress, the check requires the actual browser width to match the configured 360 × 800 and 1440 × 900 viewports, the document to fit without horizontal scrolling, and the navigation buttons and theme select to fit fully within the viewport without overlapping. It also verifies navigation, the current navigation state, and visible main content by accessible roles. The responsive check uses no TestSprite credentials. Netlify builds with `npm run build` and publishes `dist` for human previews.

The **Issue 1 TestSprite preview** check is limited to an open, non-draft pull request from the same repository's `keyboard-practice` branch into `main`, with a human author, a human-triggered event, and the `testsprite-pilot` label. It depends on local CI and waits for approval in the `testsprite-preview` GitHub Environment. After approval, the job uses the GitHub PR API to confirm current eligibility and match the event's exact head SHA. It checks out that SHA, verifies the checkout hash, then installs dependencies and builds in separate steps without the TestSprite key.

## Before enabling the pilot

1. Confirm that the `testsprite-preview` GitHub Environment enforces a required human reviewer. Enable prevention of self-review and disable administrator bypass. Verify these protections before adding secrets or applying `testsprite-pilot`.
2. Add `TESTSPRITE_API_KEY` as an environment-scoped secret for the designated TestSprite project. Only the CLI run step receives this key. The job needs no Netlify credentials or TestSprite project ID variable.
3. Keep case creation, case review and publication, and execution separately authorized. Confirm that the three approved IDs identify the published guest cases in the designated project and default environment. TestSprite credit use and cost are unknown.
4. Obtain separate human approval to run the three cases, including the CLI-managed tunnel to the runner's loopback server. Apply the opt-in label and have the designated environment reviewer inspect and approve the exact commit, including the workflow, scripts, dependencies, and app code that will execute. The runner serves only the built `dist` directory with Python's HTTP server on `127.0.0.1:5173`. The CLI's `--local 5173 --local-host 127.0.0.1` options scope its tunnel target to that server for the approved run. The workflow bounds readiness checks and stops the server when the run ends.
5. Separately authorize and verify any required-check configuration before enforcing it. Record the actual check name and outcomes for eligible, ineligible, skipped, passed, and failed runs. The **Issue 1 acceptance gate** evaluates even when the preview job is skipped and fails unless both checks succeed on the pilot PR. On other PRs it requires ordinary local CI only. Configure the acceptance gate as the required check for the pilot. Later issues and merging each require separate approval.

## Approved guest cases

| Case | TestSprite ID |
| --- | --- |
| Navigate between Test and Progress by keyboard and verify visible focus, activation, and the current view | `bd46ef89-28bd-4882-bef9-11f73d6ef5a1` |
| Choose a theme, reload, and verify the chosen appearance persists | `57f04a42-fc55-4928-8ef0-3b587ff1b88d` |
| Navigate between Test and Progress and verify visible header controls at the default viewport | `2b8b23c0-9e20-48e1-a36d-68e6b18ec1c7` |

These cases cover guest flows without authentication or production data. The pinned `@testsprite/testsprite-cli@0.16.0` runs only the three IDs and waits for results. The gate requires a successful CLI exit and a JSON summary with integer counts of three total, three passed, and zero failed, skipped, or timed-out cases. The artifact contains only those counts. The raw summary, CLI log, and npm cache are kept in a temporary runner directory and removed after the step.

## Local checks

Run `npm ci`, `npm run typecheck`, `npm test`, `node --test scripts/preview-evidence.node-spec.mjs`, and `npm run build`. The standalone Node tests use summary fixtures and require no TestSprite credentials or network access. The `.node-spec.mjs` suffix keeps them out of Vitest's file discovery. To inspect the built app locally, run `python3 -m http.server 5173 --bind 127.0.0.1 --directory dist`, open `http://127.0.0.1:5173`, and stop the server with Ctrl+C.

After building, install Chromium with `npx playwright install --with-deps chromium` and run `npm run test:responsive`. For an already installed and verified local Chromium, set `PLAYWRIGHT_CHROMIUM_EXECUTABLE` to its executable path when running the script. Playwright starts and stops its own preview and requires port 4179 to be free. The explicit `responsive.pw.mjs` match keeps this suite outside Vitest's discovery.

No end-to-end TestSprite run was performed for this edit. Live tunnel behavior and the GitHub check wiring remain unverified.
