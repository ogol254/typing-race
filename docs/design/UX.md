# UX and visual design direction

## Reference status
No screenshot was included in the checkout or request payload. This document defines a practical baseline for a simple typing practice tool; replace it with screenshot-specific measurements if a reference is supplied.

## Information architecture
- **Home / Test:** brand and account actions, theme control, duration selector, passage, typing field, live timer and metrics.
- **Result:** concise completion state, net WPM as the main score, supporting accuracy/time and character counts, retry action, save/sign-in state.
- **Progress:** summary cards, recent-session chart/list, empty state, and start-test action.

Keep navigation to Test and Progress. On small screens, avoid a dense dashboard header; prioritize the passage and input.

## Screen behavior
### Ready state
Show duration choices and a clear start instruction. The timer is idle until first input. The active test area should receive focus when the user starts.

### Active state
Use a comfortable monospace face for passage and input. Keep the passage centered in a readable column. Distinguish correct, incorrect, and pending characters with both color and non-color treatment (for example underline/background plus accessible text semantics). Auto-scroll the active line without moving the layout abruptly. Show remaining time prominently; secondary live WPM and accuracy should not compete with the passage.

### Result state
Make net WPM the visual anchor. Put accuracy and test duration nearby. Display gross WPM and character counts in supporting detail. Present **Try again** as the primary action. Saving status and guest sign-in prompt are secondary, clearly worded, and never obscure the result.

### Progress state
Summary values at top, a compact line chart for net WPM over time, then a readable session list. The chart must have a text/list equivalent and should not be the only way to understand progress. Include an honest empty state for first-time sign-in.

## Visual language
- Quiet, focused, low-distraction interface; generous whitespace around the passage.
- Neutral page surface and one strong accent for primary actions and focus.
- Light and dark palettes must preserve text and character-state contrast. Use semantic design tokens rather than hard-coded per-component colors.
- Prefer restrained transitions; respect `prefers-reduced-motion`.
- Use consistent spacing, border radius, and typography tokens; do not introduce decorative racing motifs that make typing harder to read.

## Responsive and accessibility notes
- Use a single-column layout on phone; keep duration and theme controls reachable.
- Ensure touch targets are at least 44×44 CSS px where feasible.
- Do not steal focus during a run. Provide a labeled input and a clear restart path.
- Disable autocorrect, spellcheck, and capitalization suggestions on the typing input where supported; retain a usable accessible name and instructions.
- Announce timer milestones and completion judiciously, rather than announcing every second or every character.
- Color is not the sole signal for character correctness. Maintain visible keyboard focus and sufficient contrast in both themes.
