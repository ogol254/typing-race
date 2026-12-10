import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import type { ChangeEvent } from 'react'
import { flushSync } from 'react-dom'
import { advance, createRun, durations } from '../typing/engine'
import type { Duration, Run } from '../typing/engine'
import { acceptsEdit } from '../typing/input'
import { difficulties, selectPassage } from '../typing/passages'
import type { Difficulty } from '../typing/passages'
import { formatAccuracy, formatWpm, score } from '../typing/scoring'
import { clearGuestResult, readGuestResult, storeGuestResult } from '../data/guestResult'
import { createResultId } from '../data/results'
import type { Account } from '../data/supabase'
import type { PracticeRecommendation } from '../data/progress'
import type { TestResult } from '../typing/engine'
import { leaderboardAction } from '../data/leaderboard'
import { maxEvents } from '../typing/telemetry'
import type { Edit } from '../typing/telemetry'
import { ResultInsights } from './ResultInsights'
import { AppIcon } from '../components/AppIcon'

type TestViewProps = {
  account: Account | null
  onSave: (result: TestResult, id: string, ownerId: string) => void
  saveState: { id: string; message: string } | null
  onSignIn: () => void
  onProgress?: () => void
  onPhase?: (phase: Run['phase']) => void
  onSharedDevice?: () => void
  onOnlineRace?: () => void
  practiceRecommendation: PracticeRecommendation
}

export function TestView({ account = null, practiceRecommendation = { difficulty: 'medium', focus: 'balanced', message: 'Complete a few tests to personalize your practice.' }, onSave = () => {}, saveState = null, onSignIn = () => {}, onProgress, onPhase, onSharedDevice, onOnlineRace }: Partial<TestViewProps>) {
  const edits = useRef<Edit[]>([])
  const [ranked, setRanked] = useState<{ token: string; owner: string } | null>(null)
  const [rankBusy, setRankBusy] = useState(false)
  const [rankMessage, setRankMessage] = useState('')
  const [published, setPublished] = useState(false)
  const [restored] = useState(readGuestResult)
  const [run, setRun] = useState<Run>(() => restored ? {
    phase: 'completed', result: restored.result, passage: restored.passage, input: '',
    durationSeconds: restored.result.durationSeconds, elapsedMs: restored.result.elapsedMs,
  } : createRun(selectPassage(practiceRecommendation.difficulty), 30))
  const manualDifficulty = useRef(false)
  const [attempt, setAttempt] = useState<{ id: string; ownerId: string | null } | null>(
    () => restored ? { id: restored.id, ownerId: null } : null,
  )
  const preparedResult = useRef<TestResult | null>(restored?.result ?? null)
  const accountId = account?.id ?? null
  const rankedToken = ranked?.owner === accountId ? ranked?.token : undefined
  const ownedByAnotherAccount = Boolean(attempt?.ownerId && attempt.ownerId !== accountId)
  const saveMessage = !ownedByAnotherAccount && saveState?.id === attempt?.id ? saveState?.message : undefined
  const field = useRef<HTMLTextAreaElement>(null)
  const resultHeading = useRef<HTMLHeadingElement>(null)
  const passagePanel = useRef<HTMLDivElement>(null)
  const nextCharacter = useRef<HTMLSpanElement>(null)
  const { phase, passage, durationSeconds, input, elapsedMs } = run
  const result = phase === 'completed' ? run.result : undefined
  const remaining = Math.ceil((durationSeconds * 1000 - elapsedMs) / 1000)
  const metrics = result ?? score(passage.text, input, elapsedMs)

  useLayoutEffect(() => { onPhase?.(phase) }, [onPhase, phase])

  useEffect(() => {
    if (phase !== 'ready' || manualDifficulty.current || restored) return
    if (passage.difficulty !== practiceRecommendation.difficulty) {
      setRun(createRun(selectPassage(practiceRecommendation.difficulty), durationSeconds))
    }
  }, [durationSeconds, passage.difficulty, phase, practiceRecommendation.difficulty, restored])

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
    if (phase === 'completed' || rankBusy) return
    const { value } = event.currentTarget
    const { inputType, data, isComposing } = event.nativeEvent as InputEvent
    if (isComposing || !acceptsEdit(input, value, inputType, data)) return
    if (phase === 'ready' && value) setAttempt({ id: createResultId(), ownerId: accountId })
    const now = performance.now()
    const next = advance(run, now, value)
    if (next.input !== input && edits.current.length <= maxEvents) {
      edits.current.push({ ms: next.elapsedMs, input: next.input })
    }
    setRun(next)
  }

  useEffect(() => {
    if (!result || !attempt || preparedResult.current === result) return
    preparedResult.current = result
    if (!attempt.ownerId) {
      storeGuestResult(attempt.id, result)
    } else if (attempt.ownerId === accountId) {
      onSave(result, attempt.id, attempt.ownerId)
    }
  }, [result, attempt, accountId, onSave])

  function saveCurrentResult() {
    if (!result || !attempt || !accountId || ownedByAnotherAccount) return
    if (!attempt.ownerId) {
      clearGuestResult()
      setAttempt({ ...attempt, ownerId: accountId })
    }
    onSave(result, attempt.id, accountId)
  }

  function resetRanked() {
    setRanked(null)
    setPublished(false)
    setRankMessage('')
  }

  async function prepareRanked() {
    if (!accountId || phase !== 'ready' || rankBusy) return
    setRankBusy(true)
    setRankMessage('')
    try {
      const device = window.matchMedia?.('(pointer: coarse)')?.matches ? 'mobile' : 'desktop'
      const { token } = await leaderboardAction({
        action: 'issue', difficulty: passage.difficulty, duration: durationSeconds, passage: passage.id, device,
      })
      if (!token) throw new Error('Could not prepare a ranked run.')
      setRanked({ token, owner: accountId })
      setRankMessage('Ranked run ready. Type the passage to begin.')
    } catch (error) {
      setRankMessage(error instanceof Error ? error.message : 'Could not prepare a ranked run.')
    } finally {
      setRankBusy(false)
    }
  }

  async function publishRanked() {
    if (!rankedToken || !result || rankBusy || published) return
    if (edits.current.length > maxEvents) {
      setRankMessage('This run exceeded the ranked input limit. Your personal result is still available.')
      return
    }
    setRankBusy(true)
    setRankMessage('')
    try {
      await leaderboardAction({ action: 'submit', token: rankedToken, elapsed: result.elapsedMs, events: edits.current })
      setPublished(true)
      setRankMessage('Published to the leaderboard.')
    } catch (error) {
      setRankMessage(error instanceof Error ? error.message : 'Could not publish this run.')
    } finally {
      setRankBusy(false)
    }
  }

  function retry() {
    clearGuestResult()
    edits.current = []
    resetRanked()
    setAttempt(null)
    // Make the field editable before focusing it within the mobile user gesture.
    flushSync(() => setRun(createRun(selectPassage(passage.difficulty, passage.id), durationSeconds)))
    field.current?.focus()
  }

  return (
    <section className="view-state typing-test" aria-labelledby="typing-title" data-phase={phase}>
      <h2 id="typing-title" className="visually-hidden">Typing practice</h2>
      {!result && <p className="test-state">{phase === 'ready' ? 'Ready when you are' : 'Test in progress'}</p>}
      {result && (
        <section className="test-result" aria-labelledby="result-title">
          <h3 id="result-title" ref={resultHeading} tabIndex={-1}>Test complete</h3>
          <p>{difficulties[passage.difficulty]} · {durationSeconds}-second test</p>
          <dl className="test-metrics">
            <div className="result-score"><dt>Net WPM</dt><dd>{formatWpm(result.netWpm)}</dd></div>
            <div><dt>Accuracy</dt><dd>{formatAccuracy(result.accuracy)}</dd></div>
            <div><dt>Elapsed time</dt><dd>{(result.elapsedMs / 1000).toFixed(2)} s</dd></div>
            <div><dt>Gross WPM</dt><dd>{formatWpm(result.grossWpm)}</dd></div>
            <div><dt>Correct characters</dt><dd>{result.correctChars}</dd></div>
            <div><dt>Incorrect characters</dt><dd>{result.incorrectChars}</dd></div>
          </dl>
          <button type="button" className="action" disabled={rankBusy} onClick={retry}><AppIcon name="rotateCcw" />Try again</button>
          {!ownedByAnotherAccount && (account
            ? <button type="button" className="action" onClick={saveCurrentResult}
                disabled={saveMessage === 'Saving…' || saveMessage === 'Saved to your account.'}>
                <AppIcon name={saveMessage === 'Saved to your account.' ? 'check' : 'save'} />{saveMessage === 'Saved to your account.' ? 'Saved' : 'Save result'}
              </button>
            : <button type="button" className="action" onClick={onSignIn}><AppIcon name="logIn" />Sign in with Google to save</button>)}
          <p>{saveMessage ?? (ownedByAnotherAccount ? 'This result belongs to a different account.'
            : account ? 'This result is ready to save.'
              : 'This guest result wasn’t saved. Sign-in is required to retain results.')}</p>
          {rankedToken && <button className="action" type="button" disabled={rankBusy || published}
            onClick={() => void publishRanked()}><AppIcon name="trophy" />Publish ranked score</button>}
        </section>
      )}
      {result && <ResultInsights passage={passage.text} edits={edits.current} elapsed={result.elapsedMs} />}
      <div className={result ? "test-controls visually-hidden" : "test-controls"}>
        <label>
          Difficulty
          <select value={passage.difficulty} disabled={phase !== 'ready' || rankBusy} onChange={event => {
            manualDifficulty.current = true
            resetRanked()
            setRun(createRun(selectPassage(event.target.value as Difficulty), durationSeconds))
          }}>
            {Object.entries(difficulties).map(([value, label]) => (
              <option key={value} value={value}>{label}</option>
            ))}
          </select>
        </label>
        <label>
          Duration
          <select value={durationSeconds} disabled={phase !== 'ready' || rankBusy} onChange={event => {
            resetRanked()
            setRun(createRun(passage, Number(event.target.value) as Duration))
          }}>
            {durations.map(seconds => <option key={seconds} value={seconds}>{seconds} seconds</option>)}
          </select>
        </label>
      </div>
      {!result && account && phase === 'ready' && <aside className="practice-recommendation" aria-label="Practice recommendation">
        <strong>Suggested focus: {practiceRecommendation.focus}</strong>
        <p>{practiceRecommendation.message}</p>
      </aside>}

      {!result && (
        <dl className="test-metrics">
          <div><dt>Time remaining</dt><dd>{remaining} s</dd></div>
          <div><dt>Net WPM</dt><dd>{formatWpm(metrics.netWpm)}</dd></div>
          <div><dt>Accuracy</dt><dd>{formatAccuracy(metrics.accuracy)}</dd></div>
        </dl>
      )}

      {!result && <progress className="time-track" aria-label="Time remaining" value={remaining} max={durationSeconds} />}
      <div className="test-passage" ref={passagePanel} hidden={Boolean(result)} onClick={() => field.current?.focus()}>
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

      {phase === 'running' && <p className="typing-legend">Correct · <span>Error (backspace to fix)</span> · Not typed</p>}
      {phase === 'ready' && onSharedDevice && <div className="test-actions">
        <button type="button" onClick={onSharedDevice}><AppIcon name="users" />Race on this device</button>
      </div>}
      {phase === 'ready' && account && onOnlineRace && <div className="test-actions">
        <button type="button" onClick={onOnlineRace}><AppIcon name="zap" />Race online</button>
      </div>}
      <label className={result ? 'visually-hidden' : 'typing-label'} htmlFor="typing-input">{result ? 'Completed input' : 'Type the passage'}</label>
      <p id="typing-instructions" className={result ? 'visually-hidden' : undefined}>{result ? 'Your typing is locked for this run.'
        : 'Click the passage or focus the field to type. The timer starts with your first character. Paste and automatic replacements are blocked.'}</p>
      <textarea
        id="typing-input"
        ref={field}
        aria-describedby="typing-instructions practice-passage"
        rows={3}
        value={input}
        className={result ? 'visually-hidden' : undefined}
        placeholder="Start typing to begin your race…"
        readOnly={Boolean(result) || rankBusy}
        tabIndex={result ? -1 : undefined}
        autoCapitalize="none"
        autoCorrect="off"
        autoComplete="off"
        spellCheck={false}
        onChange={changeInput}
        onPaste={event => event.preventDefault()}
        onDrop={event => event.preventDefault()}
      />
      {!result && (phase === 'running' || account) && <div className="test-actions">
        {phase === 'running' && <button type="button" onClick={retry}><AppIcon name="rotateCcw" />Restart</button>}
        {phase === 'ready' && account && !rankedToken &&
          <button type="button" disabled={rankBusy} onClick={() => void prepareRanked()}>Prepare ranked run</button>}
        {phase === 'ready' && rankedToken && <button type="button" onClick={resetRanked}>Practice instead</button>}
      </div>}
      {rankMessage && <p aria-live="polite">{rankMessage}</p>}
      <p className="visually-hidden" role="status">
        {result ? 'Test complete. Your scores are available.'
          : phase === 'running' && remaining <= 5 ? 'Five seconds or less remaining.' : ''}
      </p>
      {onProgress && <aside className="practice-footer">
        <p>{account ? 'Review your saved runs and personal bests.' : 'Sign in to save your results and track your progress.'}</p>
        <button type="button" onClick={onProgress}>View progress <AppIcon name="arrowRight" /></button>
      </aside>}
    </section>
  )
}
