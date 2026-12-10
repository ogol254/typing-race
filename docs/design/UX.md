# UX and visual design direction

## Approved Pen frames

| Screen | Dark | Light |
|---|---|---|
| Desktop test | Dp5ny | S5TfT1 |
| Active test | GK9kw | C5wHp |
| Result insights | BfhUH | LbFON |
| Desktop progress | s8Fo3Z | WKmOM |
| Mobile test | Hnf8s | hxXr1 |
| Leaderboard | tUPtq | SbfNM |

Appearance options are in yA8Xf. The checked-in `design.pen` is the source for Issue #6's green/charcoal and green/white palettes, layout, and visual hierarchy. Use native controls where they preserve the established keyboard and mobile behavior. Leaderboard sample rows and Custom difficulty are reference-only. The live table uses real public data and can scroll inside its own region on phones.

## Screen behavior
### Ready state
Show difficulty and duration choices with defaults (Medium and 30 seconds), a clear start instruction, and an idle timer. Users can tab to or tap the labeled typing field. The English passages accept single printable ASCII characters and native deletions, including selection edits. Paste, drop, composition updates, and automatic replacements are excluded from scoring. The timer begins at the first accepted character, not when the page loads or the user selects an option.

### Active state
Use a comfortable monospace face for passage and input. Keep the passage centered in a readable column. Show time remaining, live WPM, and accuracy in a compact stats row inspired by the reference. Distinguish correct, incorrect, and pending characters with both color and non-color treatments. Keep the current character/caret obvious. Auto-scroll the active line without abrupt layout movement. Avoid network calls on each keypress.

### Result state
Make net WPM the visual anchor. Put accuracy and elapsed time nearby. Show gross WPM and correct/incorrect character counts as supporting detail. On completion, move focus from the typing field to the result heading so the next Tab reaches **Try again**. Leave focus in place if the visitor has moved to another control. Keep the final input read-only and lock the settings until retry. Retry loads a fresh passage at the same difficulty and duration and returns focus to the editable typing field.

The guest result screen explains that the current run was not saved and offers Google sign-in to retain it. Keep the current result visible while sign-in completes; if the account becomes available, offer an explicit save action with retry. The result shows five-second pacing intervals (and a shorter final interval when needed) and the most frequently missed expected keys. A run restored from session storage has aggregate scores only. Ranked publication is a separate explicit action.

### Progress state
Show total tests, personal best and average net WPM, latest accuracy, a chronological trend, and a readable list of sessions. The chart must have a text/list equivalent. Include loading, recoverable error, and honest empty states for new accounts.

## Visual tokens and layout
- **Surfaces:** charcoal page and green-gray inset panels in dark mode, white cards on a pale green canvas in light mode.
- **Text:** bright neutral primary text, subdued green-gray secondary text, high-contrast timer and score numerals.
- **Accent:** lime on dark surfaces and forest green on light surfaces for primary actions and metrics, green for correct input, and red with an underline for incorrect input.
- **Shape:** modest rounded corners and thin low-contrast borders; keep panels visually grouped without heavy shadows.
- **Type:** use Space Grotesk for headings and the brand, Geist for interface text, and Geist Mono for passages and scores in both themes. Desktop reference sizes are 25px for the brand, 48px for the test title, 42px for progress/leaderboard titles, 40px for live metrics, 52px for result scores, and 23px for passages. On narrow screens reduce these to 23px, 38px, 30px, and 16px respectively. Use a 16px body base, 1.5 body line height, 1.12 heading line height, and tabular numerals for time and score where supported. Fonts are bundled locally for reliable offline use.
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
