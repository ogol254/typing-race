# UX and visual design direction

## Reference screenshots
The provided TypeRacer screenshots establish the visual and interaction reference:

- A dark navy page with a compact fixed-feeling top bar, lavender/purple primary actions, rounded blue-gray panels, and high-contrast monospace typing text.
- A centered test card with difficulty control, a large passage area, and compact TIME, WPM, and ACCURACY readouts aligned above it.
- Correct text is bright teal/green; upcoming text is muted blue-gray; the active caret is visually clear. Errors must receive a distinct treatment.
- A result includes a clear **Try Again** action and a secondary sign-in action for submitting/saving a run.
- Below the test, a pacing chart shows WPM over time, followed by a Most Missed Keys summary. A Global Leaderboard table follows with difficulty/device filters.
- The idle reference shows the same readable passage with timer at zero and clear start affordance/caret.
- The top bar includes branding, Google sign-in, theme/settings/help affordances, and a support action.

These are design cues, not a pixel-perfect reproduction requirement. The initial MVP prioritizes a calm, focused test and personal history. The global leaderboard is a later phase (see PRD); do not add a public leaderboard or user support/payment workflow to MVP merely because those appear in the reference.

## Information architecture
- **Test:** brand/navigation, account and theme controls, difficulty and duration choices, passage, typing input, live time/WPM/accuracy.
- **Result:** net WPM as the main score, accuracy/time and character counts, pacing chart, missed-key summary, retry action, and guest/saved state.
- **Progress:** personal summary cards, trend of recent net WPM, accessible session list, empty state, and start-test action.
- **Future community:** a global leaderboard may be added after privacy, ranking, moderation, and abuse protections are designed.

Keep navigation to Test and Progress for MVP. On small screens, simplify the header and prioritize passage/input.

## Screen behavior
### Ready state
Show difficulty and duration choices with defaults (Medium and 30 seconds), a clear start instruction, and an idle timer. Users can tab to or tap the labeled typing field. The English passages accept single printable ASCII characters and native deletions, including selection edits. Paste, drop, composition updates, and automatic replacements are excluded from scoring. The timer begins at the first accepted character, not when the page loads or the user selects an option.

### Active state
Use a comfortable monospace face for passage and input. Keep the passage centered in a readable column. Show time remaining, live WPM, and accuracy in a compact stats row inspired by the reference. Distinguish correct, incorrect, and pending characters with both color and non-color treatments. Keep the current character/caret obvious. Auto-scroll the active line without abrupt layout movement. Avoid network calls on each keypress.

### Result state
Make net WPM the visual anchor. Put accuracy and elapsed time nearby. Show gross WPM and correct/incorrect character counts as supporting detail. On completion, move focus from the typing field to the result heading so the next Tab reaches **Try again**. Leave focus in place if the visitor has moved to another control. Keep the final input read-only and lock the settings until retry. Retry loads a fresh passage at the same difficulty and duration and returns focus to the editable typing field.

The guest result screen explains that the current run was not saved and offers Google sign-in to retain it. Keep the current result visible while sign-in completes; if the account becomes available, offer an explicit save action with retry. The screen shows final metrics and explains that pacing and missed-key data are currently unavailable. Add the compact pacing chart and most-missed-keys list with accessible text equivalents once the engine captures those data.

### Progress state
Show total tests, personal best and average net WPM, latest accuracy, a chronological trend, and a readable list of sessions. The chart must have a text/list equivalent. Include loading, recoverable error, and honest empty states for new accounts.

## Visual tokens and layout
- **Surfaces:** deep navy page background; slightly lighter blue-gray header and card surfaces; darker inset typing panel. Light mode uses equivalent semantic surface layers.
- **Text:** bright neutral primary text, subdued blue-gray secondary text, high-contrast timer and score numerals.
- **Accent:** lavender/purple for primary action and active metric; teal/green for correct input; amber or coral for incorrect input and warnings.
- **Shape:** modest rounded corners and thin low-contrast borders; keep panels visually grouped without heavy shadows.
- **Type:** clean sans-serif UI labels and a highly legible monospace passage/input face. Use tabular numerals for time and score where supported.
- **Density:** compact top controls and stats, generous passage line-height and padding. Do not let analytics crowd the active test.
- **Motion:** restrained transitions; respect `prefers-reduced-motion`.

Use semantic CSS/design tokens rather than one-off component colors. Verify all state colors and text against WCAG 2.2 AA contrast intent in both themes.

## Responsive and accessibility notes
- Use a single-column layout on phones; place test metrics above the passage and allow controls to wrap without overlap.
- Ensure touch targets are at least 44×44 CSS px where feasible.
- Do not steal focus during a run. Provide a labeled input and a clear restart path.
- Disable autocorrect, spellcheck, and capitalization suggestions on the typing input where supported; retain a usable accessible name and instructions.
- Announce selected duration/difficulty and completion, not every second or every character. Provide a time warning at a few useful milestones.
- Color is not the sole signal for correctness. Preserve visible keyboard focus and caret in both themes.
- Charts must have text summaries or a table equivalent; never rely on color alone to distinguish series.
