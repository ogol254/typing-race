import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import type { ChangeEvent } from 'react'
import { advance, createRun, durations } from '../typing/engine'
import type { Duration, Run, TestResult } from '../typing/engine'
import { acceptsEdit } from '../typing/input'
import { difficulties, selectPassage } from '../typing/passages'
import type { Difficulty } from '../typing/passages'
import { formatAccuracy, formatWpm, score } from '../typing/scoring'
import { AppIcon } from '../components/AppIcon'

type PlayerResult = Readonly<{ name: string; result: TestResult }>
const maxPlayers = 4

export function SharedRaceView({ onExit }: { onExit: () => void }) {
  const [players, setPlayers] = useState(['', ''])
  const [duration, setDuration] = useState<Duration>(30)
  const [difficulty, setDifficulty] = useState<Difficulty>('medium')
  const [round, setRound] = useState(0)
  const [completed, setCompleted] = useState<PlayerResult[]>([])
  const [phase, setPhase] = useState<'setup' | 'typing' | 'handoff' | 'results'>('setup')
  const [run, setRun] = useState<Run>(() => createRun(selectPassage('medium'), 30))
  const [error, setError] = useState('')
  const field = useRef<HTMLTextAreaElement>(null)
  const passagePanel = useRef<HTMLDivElement>(null)
  const nextCharacter = useRef<HTMLSpanElement>(null)
  const passage = selectPassage(difficulty)
  const remaining = Math.ceil((duration * 1000 - run.elapsedMs) / 1000)
  const metrics = run.phase === 'completed' ? run.result : score(passage.text, run.input, run.elapsedMs)

  useEffect(() => {
    if (phase !== 'typing' || run.phase !== 'running') return
    const tick = () => setRun(current => advance(current, performance.now()))
    const timer = window.setInterval(tick, 50)
    document.addEventListener('visibilitychange', tick)
    return () => {
      window.clearInterval(timer)
      document.removeEventListener('visibilitychange', tick)
    }
  }, [phase, run.phase])

  useEffect(() => {
    if (phase === 'typing' && run.phase === 'completed') {
      setCompleted(previous => [...previous, { name: players[round], result: run.result }])
      setPhase('handoff')
    }
  }, [phase, players, round, run])

  useLayoutEffect(() => {
    if (phase === 'typing') field.current?.focus()
  }, [phase, round])

  useEffect(() => {
    if (phase !== 'typing') return
    const panel = passagePanel.current
    const next = nextCharacter.current
    if (!panel || !next) return
    const bounds = panel.getBoundingClientRect()
    const character = next.getBoundingClientRect()
    if (character.bottom > bounds.bottom) panel.scrollTop += character.bottom - bounds.bottom
    if (character.top < bounds.top) panel.scrollTop -= bounds.top - character.top
  }, [phase, run.input.length])

  function changeInput(event: ChangeEvent<HTMLTextAreaElement>) {
    if (phase !== 'typing' || run.phase === 'completed') return
    const { value } = event.currentTarget
    const { inputType, data, isComposing } = event.nativeEvent as InputEvent
    if (isComposing || !acceptsEdit(run.input, value, inputType, data)) return
    setRun(current => advance(current, performance.now(), value))
  }

  function updatePlayer(index: number, value: string) {
    setPlayers(previous => previous.map((player, playerIndex) => playerIndex === index ? value : player))
    setError('')
  }

  function startRace() {
    const names = players.map(name => name.trim())
    const normalized = names.map(name => name.toLocaleLowerCase())
    if (names.some(name => name.length < 1 || name.length > 24)) {
      setError('Enter a name of 1 to 24 characters for each player.')
      return
    }
    if (new Set(normalized).size !== normalized.length) {
      setError('Each player needs a different name.')
      return
    }
    setPlayers(names)
    setRound(0)
    setCompleted([])
    setRun(createRun(passage, duration))
    setPhase('typing')
  }

  function nextTurn() {
    if (round + 1 >= players.length) {
      setPhase('results')
      return
    }
    setRound(previous => previous + 1)
    setRun(createRun(passage, duration))
    setPhase('typing')
  }

  function reset() {
    setRound(0)
    setCompleted([])
    setRun(createRun(passage, duration))
    setPhase('setup')
  }

  return (
    <section className="view-state shared-race" aria-labelledby="shared-race-title">
      <div className="shared-race-heading">
        <div>
          <p className="eyebrow">Pass and play</p>
          <h2 id="shared-race-title" tabIndex={-1}>Race together, one turn at a time.</h2>
          <p>Everyone types the same passage with the same settings. Scores stay separate on this device.</p>
        </div>
        <button type="button" className="action" onClick={onExit}><AppIcon name="arrowLeft" />Back to practice</button>
      </div>

      {phase === 'setup' && <>
        <fieldset className="shared-player-list">
          <legend>Players</legend>
          {players.map((name, index) => <label key={index}>
            Player {index + 1}
            <input maxLength={24} value={name} onChange={event => updatePlayer(index, event.target.value)} placeholder={`Player ${index + 1}`} />
          </label>)}
          {players.length < maxPlayers && <button type="button" className="text-button" onClick={() => setPlayers(previous => [...previous, ''])}>
            <AppIcon name="plus" />Add another player
          </button>}
          {players.length > 2 && <button type="button" className="text-button" onClick={() => setPlayers(previous => previous.slice(0, -1))}>
            Remove last player
          </button>}
        </fieldset>
        <div className="test-controls">
          <label>Difficulty
            <select value={difficulty} onChange={event => setDifficulty(event.target.value as Difficulty)}>
              {Object.entries(difficulties).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </select>
          </label>
          <label>Duration
            <select value={duration} onChange={event => setDuration(Number(event.target.value) as Duration)}>
              {durations.map(seconds => <option key={seconds} value={seconds}>{seconds} seconds</option>)}
            </select>
          </label>
        </div>
        {error && <p role="alert" className="inline-error">{error}</p>}
        <button type="button" className="action action-primary" onClick={startRace}><AppIcon name="zap" />Start shared race</button>
      </>}

      {phase === 'typing' && <>
        <p className="shared-turn">Turn {round + 1} of {players.length} · <strong>{players[round]}</strong></p>
        <dl className="test-metrics">
          <div><dt>Time remaining</dt><dd>{remaining} s</dd></div>
          <div><dt>Net WPM</dt><dd>{formatWpm(metrics.netWpm)}</dd></div>
          <div><dt>Accuracy</dt><dd>{formatAccuracy(metrics.accuracy)}</dd></div>
        </dl>
        <progress className="time-track" aria-label="Time remaining" value={remaining} max={duration} />
        <div className="test-passage shared-passage" ref={passagePanel} onClick={() => field.current?.focus()}>
          <p className="visually-hidden" id="shared-passage-text">{passage.text}</p>
          <div aria-hidden="true">{Array.from(passage.text, (character, index) => {
            const state = index >= run.input.length ? 'pending' : character === run.input[index] ? 'correct' : 'incorrect'
            const isNext = index === run.input.length
            return <span key={index} data-character={state} data-next={isNext || undefined} ref={isNext ? nextCharacter : undefined}>{character}</span>
          })}</div>
        </div>
        <label className="typing-label" htmlFor="shared-typing-input">Type the passage, {players[round]}</label>
        <p id="shared-typing-instructions">Your turn starts on the first character. Your score will be hidden from the next player.</p>
        <textarea id="shared-typing-input" ref={field} aria-describedby="shared-typing-instructions shared-passage-text" rows={3}
          value={run.input} placeholder="Start typing to begin your turn…" autoCapitalize="none" autoCorrect="off" autoComplete="off" spellCheck={false}
          onChange={changeInput} onPaste={event => event.preventDefault()} onDrop={event => event.preventDefault()} />
        <p className="typing-legend">Correct · <span>Error (Backspace to fix) · Not typed</span></p>
      </>}

      {phase === 'handoff' && <div className="shared-handoff" role="status">
        <AppIcon name="users" size={28} />
        <h3>Turn complete</h3>
        <p>{round + 1 < players.length ? `Pass the device to ${players[round + 1]}. ${players[round]}'s result stays hidden until everyone finishes.` : 'Everyone has finished. See the race results.'}</p>
        <button type="button" className="action action-primary" onClick={nextTurn}>{round + 1 < players.length ? `Ready, ${players[round + 1]}` : 'Show results'}</button>
      </div>}

      {phase === 'results' && <section className="shared-results" aria-labelledby="shared-results-title">
        <h3 id="shared-results-title">Shared race results</h3>
        <ol>{[...completed].sort((a, b) => b.result.netWpm - a.result.netWpm).map(({ name, result }) => <li key={name}>
          <strong>{name}</strong><span>{formatWpm(result.netWpm)} net WPM</span><span>{formatAccuracy(result.accuracy)}</span>
        </li>)}</ol>
        <p>These results are stored only in this page session. Each player can sign in separately to save a personal result.</p>
        <button type="button" className="action action-primary" onClick={reset}>Race again</button>
      </section>}
    </section>
  )
}
