# Issue 1 CI pilot

The ordinary **Issue 1 local CI** check installs locked dependencies on Node 22 and runs typechecking, application tests, Node evidence tests, and the production build. Netlify builds with `npm run build` and publishes `dist`.

The **Issue 1 TestSprite preview** check is limited to an open, non-draft pull request from the same repository's `keyboard-practice` branch into `main`, with a human author, a human-triggered event, and the `testsprite-pilot` label. It depends on local CI and waits for approval in the `testsprite-preview` GitHub Environment. It rechecks current PR eligibility and the event's exact head SHA after approval. The reviewer must inspect that SHA, including the workflow, scripts, and app code that will execute.

## Before enabling the pilot

1. Confirm that the `testsprite-preview` GitHub Environment exists and actually enforces a required human reviewer. Enable prevention of self-review and disable administrator bypass. Verify these protections before adding any secrets or applying `testsprite-pilot`. Keep the preview job disabled until the stated protections are available.
2. Set environment variables `NETLIFY_SITE_ID`, `NETLIFY_SITE_NAME`, and `TESTSPRITE_PROJECT_ID` in the GitHub Environment. Add only environment-scoped secrets `NETLIFY_READ_TOKEN` (read-only access for deploy lookup) and `TESTSPRITE_API_KEY`. The credentials go to separate steps.
3. Create the proposed cases in a separately authorized step. Review and publish those cases separately in the designated TestSprite project and default environment. Confirm how the published cases match the `issue-1` CI filter before approving a run. TestSprite credit use is unknown.
4. Obtain separate human approval to run the preview test. Apply the opt-in label and have the designated reviewer approve the run for the reviewed commit after its Netlify deploy preview is ready. The lookup requires the exact PR number, commit, and deploy-preview context and accepts only the immutable HTTPS URL for the configured site and deploy ID. If publication is still pending when the job checks, the job fails. Rerun after the correct deploy is ready, using the same review gate.
5. Verify the actual GitHub check and marker wiring on the real deployment before making any check required. Record the observed check name, the TestSprite filter match, and the outcomes for eligible, ineligible, skipped, passed, and failed runs. The **Issue 1 acceptance gate** evaluates even when the preview job is skipped and explicitly fails unless it succeeded on the pilot PR. On other PRs it requires ordinary local CI only. Require the acceptance gate rather than the conditionally skipped preview job when configuring the pilot check. Do not treat that pilot-only rule as coverage for later issues. Merging requires a separate human decision.

## Proposed guest cases

- Navigate between Test and Progress by keyboard and verify visible focus, activation, and the current view.
- Choose a theme, reload, and verify the chosen appearance persists.
- Check the shell at desktop and mobile widths, including access to navigation and theme controls without clipping.

Use guest-only flows with no authentication or production data. Successful CI evidence consists of positive, equal passed and total counts, with zero skipped, failed, and timed-out tests, plus a CLI summary. The uploaded artifact contains only the validated counts. The raw CLI summary stays on the runner.

The case marker and required-check wiring are pending verification against a real deployment. This local pilot implementation created and published no TestSprite cases, used no external credentials, and performed no end-to-end verification.

## Local checks

Run `npm run typecheck`, `npm test`, `node --test scripts/preview-evidence.node-spec.mjs`, and `npm run build`. The `.node-spec.mjs` suffix keeps the standalone Node suite out of Vitest's file discovery.
