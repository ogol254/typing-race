import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import type { ChangeEvent } from 'react'
import { flushSync } from 'react-dom'
import { advance, createRun, durations } from '../typing/engine'
import type { Duration } from '../typing/engine'
import { acceptsEdit } from '../typing/input'
import { difficulties, selectPassage } from '../typing/passages'
import type { Difficulty } from '../typing/passages'
import { formatAccuracy, formatWpm, score } from '../typing/scoring'

export function TestView() {
  const [run, setRun] = useState(() => createRun(selectPassage('medium'), 30))
  const field = useRef<HTMLTextAreaElement>(null)
  const resultHeading = useRef<HTMLHeadingElement>(null)
  const passagePanel = useRef<HTMLDivElement>(null)
  const nextCharacter = useRef<HTMLSpanElement>(null)
  const { phase, passage, durationSeconds, input, elapsedMs } = run
  const result = phase === 'completed' ? run.result : undefined
  const remaining = Math.ceil((durationSeconds * 1000 - elapsedMs) / 1000)
  const metrics = result ?? score(passage.text, input, elapsedMs)

  useLayoutEffect(() => {
    if (phase !== 'completed') return
    const active = document.activeElement
    if (active === field.current || active === document.body) resultHeading.current?.focus()
  }, [phase])

  useEffect(() => {
    if (phase !== 'running') return
    function tick() {
      const now = performance.now()
      setRun(current => advance(current, now))
    }

    const timer = window.setInterval(tick, 50)
    document.addEventListener('visibilitychange', tick)
    return () => {
      window.clearInterval(timer)
      document.removeEventListener('visibilitychange', tick)
    }
  }, [phase])

  useEffect(() => {
    const panel = passagePanel.current
    const next = nextCharacter.current
    if (!panel || !next) return
    const bounds = panel.getBoundingClientRect()
    const character = next.getBoundingClientRect()
    if (character.bottom > bounds.bottom) panel.scrollTop += character.bottom - bounds.bottom
    if (character.top < bounds.top) panel.scrollTop -= bounds.top - character.top
  }, [input.length, passage.id, phase])

  function changeInput(event: ChangeEvent<HTMLTextAreaElement>) {
    if (phase === 'completed') return
    const { value } = event.currentTarget
    const { inputType, data, isComposing } = event.nativeEvent as InputEvent
    if (isComposing || !acceptsEdit(input, value, inputType, data)) return
    const now = performance.now()
    setRun(current => advance(current, now, value))
  }

  function retry() {
    // Make the field editable before focusing it within the mobile user gesture.
    flushSync(() => setRun(createRun(selectPassage(passage.difficulty, passage.id), durationSeconds)))
    field.current?.focus()
  }

  return (
    <section className="view-state typing-test" aria-labelledby="typing-title">
      <h2 id="typing-title">Typing practice</h2>
      {result && (
        <section className="test-result" aria-labelledby="result-title">
          <h3 id="result-title" ref={resultHeading} tabIndex={-1}>Test complete</h3>
          <dl className="test-metrics">
            <div className="result-score"><dt>Net WPM</dt><dd>{formatWpm(result.netWpm)}</dd></div>
            <div><dt>Accuracy</dt><dd>{formatAccuracy(result.accuracy)}</dd></div>
            <div><dt>Elapsed time</dt><dd>{(result.elapsedMs / 1000).toFixed(2)} s</dd></div>
            <div><dt>Gross WPM</dt><dd>{formatWpm(result.grossWpm)}</dd></div>
            <div><dt>Correct characters</dt><dd>{result.correctChars}</dd></div>
            <div><dt>Incorrect characters</dt><dd>{result.incorrectChars}</dd></div>
          </dl>
          <button type="button" className="action" onClick={retry}>Try again</button>
          <p>This guest result wasn’t saved. Sign-in is required to retain results and is currently unavailable.</p>
          <p>Pacing and missed-key data aren’t collected in this version.</p>
        </section>
      )}
      <div className="test-controls">
        <label>
          Difficulty
          <select value={passage.difficulty} disabled={phase !== 'ready'} onChange={event => {
            setRun(createRun(selectPassage(event.target.value as Difficulty), durationSeconds))
          }}>
            {Object.entries(difficulties).map(([value, label]) => (
              <option key={value} value={value}>{label}</option>
            ))}
          </select>
        </label>
        <label>
          Duration
          <select value={durationSeconds} disabled={phase !== 'ready'} onChange={event => {
            setRun(createRun(passage, Number(event.target.value) as Duration))
          }}>
            {durations.map(seconds => <option key={seconds} value={seconds}>{seconds} seconds</option>)}
          </select>
        </label>
      </div>

      {!result && (
        <dl className="test-metrics">
          <div><dt>Time remaining</dt><dd>{remaining} s</dd></div>
          <div><dt>Net WPM</dt><dd>{formatWpm(metrics.netWpm)}</dd></div>
          <div><dt>Accuracy</dt><dd>{formatAccuracy(metrics.accuracy)}</dd></div>
        </dl>
      )}

      <div className="test-passage" ref={passagePanel} tabIndex={result ? -1 : undefined}>
        <p id="practice-passage" className="visually-hidden">{passage.text}</p>
        <div aria-hidden="true">
          {Array.from(passage.text, (character, index) => {
            const state = index >= input.length ? 'pending' : character === input[index] ? 'correct' : 'incorrect'
            const isNext = !result && index === input.length
            return (
              <span key={index} data-character={state} data-next={isNext || undefined}
                ref={isNext ? nextCharacter : undefined}>
                {character}
              </span>
            )
          })}
        </div>
      </div>

      <label className="typing-label" htmlFor="typing-input">{result ? 'Completed input' : 'Type the passage'}</label>
      <p id="typing-instructions">{result ? 'Your typing is locked for this run.'
        : 'The timer starts with your first character. Paste and automatic replacements are blocked.'}</p>
      <textarea
        id="typing-input"
        ref={field}
        aria-describedby="typing-instructions practice-passage"
        rows={3}
        value={input}
        readOnly={Boolean(result)}
        tabIndex={result ? -1 : undefined}
        autoCapitalize="none"
        autoCorrect="off"
        autoComplete="off"
        spellCheck={false}
        onChange={changeInput}
        onPaste={event => event.preventDefault()}
        onDrop={event => event.preventDefault()}
      />
      <p role="status">
        {result ? 'Test complete. Your scores are available.'
          : phase === 'running' && remaining <= 5 ? 'Five seconds or less remaining.' : ''}
      </p>
    </section>
  )
}
