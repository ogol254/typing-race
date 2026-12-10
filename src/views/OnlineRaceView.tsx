import { useEffect, useRef, useState } from 'react'
import type { ChangeEvent } from 'react'
import { advance, createRun, createTimedRun, durations } from '../typing/engine'
import type { Duration, Run, TestResult } from '../typing/engine'
import { acceptsEdit } from '../typing/input'
import { difficulties, findPassage, selectPassage } from '../typing/passages'
import type { Difficulty } from '../typing/passages'
import { formatAccuracy, formatWpm, score } from '../typing/scoring'
import type { Account } from '../data/supabase'
import type { Edit } from '../typing/telemetry'
import { createResultId } from '../data/results'
import { ResultInsights } from './ResultInsights'
import { AppIcon } from '../components/AppIcon'
import {
  cancelWaitingRace, completeLiveRace, createRoom, getLiveRace, joinRoom, leaveRaceChannel,
  quickMatch, sendRaceProgress, startRoomRace, subscribeToRace,
} from '../data/races'
import type { LiveRace, RaceProgress } from '../data/races'
import type { RealtimeChannel } from '@supabase/supabase-js'

type EntryMode = 'quick' | 'create' | 'join'
type Stage = 'setup' | 'lobby' | 'countdown' | 'typing' | 'submitting' | 'done' | 'error'
type Props = {
  account: Account
  onExit: () => void
  onSave: (result: TestResult, id: string, ownerId: string) => Promise<boolean> | boolean
}

export function OnlineRaceView({ account, onExit, onSave }: Props) {
  const [entry, setEntry] = useState<EntryMode>('quick')
  const [displayName, setDisplayName] = useState('Racer')
  const [code, setCode] = useState('')
  const [difficulty, setDifficulty] = useState<Difficulty>('medium')
  const [duration, setDuration] = useState<Duration>(30)
  const [race, setRace] = useState<LiveRace | null>(null)
  const [stage, setStage] = useState<Stage>('setup')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [connection, setConnection] = useState('Connecting…')
  const [presentNames, setPresentNames] = useState<string[]>([])
  const [progress, setProgress] = useState<Record<string, RaceProgress>>({})
  const [run, setRun] = useState<Run>(() => createRun(selectPassage('medium'), 30))
  const [verifiedResult, setVerifiedResult] = useState<TestResult | null>(null)
  const [saved, setSaved] = useState<boolean | null>(null)
  const edits = useRef<Edit[]>([])
  const runRef = useRef(run)
  runRef.current = run
  const channel = useRef<RealtimeChannel | null>(null)
  const playerKey = useRef(createResultId())
  const submitted = useRef(false)
  const typingField = useRef<HTMLTextAreaElement>(null)
  const passagePanel = useRef<HTMLDivElement>(null)
  const nextCharacter = useRef<HTMLSpanElement>(null)
  const passage = race ? findPassage(race.difficulty, race.passageId) : undefined
  const metrics = run.phase === 'completed' ? run.result : score(passage?.text ?? '', run.input, run.elapsedMs)
  const remaining = Math.ceil(((race?.durationSeconds ?? duration) * 1000 - run.elapsedMs) / 1000)

  function applySnapshot(snapshot: LiveRace) {
    setRace(snapshot)
    setError('')
    if (snapshot.status === 'running') setStage('countdown')
    else if (snapshot.status === 'completed') setStage('done')
    else setStage('lobby')
  }

  useEffect(() => {
    if (!race) return
    const live = subscribeToRace(race.id, account.id, displayName, {
      onProgress: value => setProgress(previous => ({ ...previous, [value.playerKey]: value })),
      onPresence: names => setPresentNames(names),
      onEvent: event => {
        if (event === 'started' || event === 'player_joined' || event === 'finished' || event === 'updated') {
          void getLiveRace(race.id).then(applySnapshot).catch(reason => {
            setError(reason instanceof Error ? reason.message : 'Could not refresh the race room.')
          })
        }
      },
      onStatus: status => {
        setConnection(status)
        if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') setError('The race connection was interrupted. Check your network and retry the room.')
      },
    })
    channel.current = live
    return () => {
      channel.current = null
      void leaveRaceChannel(live)
    }
  }, [account.id, displayName, race?.id])

  useEffect(() => {
    if (stage !== 'countdown' || !race?.startsAt || !passage) return
    const startsAt = Date.parse(race.startsAt)
    const wait = Math.max(0, startsAt - Date.now())
    const timer = window.setTimeout(() => {
      const startPerformanceTime = performance.now() - Math.max(0, Date.now() - startsAt)
      const started = createTimedRun(passage, race.durationSeconds, startPerformanceTime)
      edits.current = []
      submitted.current = false
      setVerifiedResult(null)
      setRun(started)
      setStage('typing')
    }, wait)
    return () => window.clearTimeout(timer)
  }, [passage, race?.durationSeconds, race?.startsAt, stage])

  useEffect(() => {
    if (stage !== 'typing') return
    typingField.current?.focus()
    const ticker = window.setInterval(() => {
      const current = runRef.current
      runRef.current = advance(current, performance.now())
      setRun(runRef.current)
    }, 50)
    const visibilityTick = () => {
      runRef.current = advance(runRef.current, performance.now())
      setRun(runRef.current)
    }
    document.addEventListener('visibilitychange', visibilityTick)
    return () => {
      window.clearInterval(ticker)
      document.removeEventListener('visibilitychange', visibilityTick)
    }
  }, [stage])

  useEffect(() => {
    if (stage !== 'typing' || !passage) return
    const ticker = window.setInterval(() => {
      const current = runRef.current
      if (current.phase === 'completed' || !channel.current) return
      const percent = Math.min(100, Math.floor(current.input.length / passage.text.length * 100))
      void sendRaceProgress(channel.current, {
        playerKey: playerKey.current, displayName, percent, finished: false,
      }).catch(() => {})
    }, 500)
    return () => window.clearInterval(ticker)
  }, [displayName, passage, stage])

  useEffect(() => {
    if (stage !== 'typing' || run.phase !== 'completed' || submitted.current || !race) return
    submitted.current = true
    setStage('submitting')
    void (async () => {
      try {
        const verified = await completeLiveRace(race.id, run.result.elapsedMs, edits.current)
        setVerifiedResult(verified.result)
        await sendRaceProgress(channel.current!, {
          playerKey: playerKey.current, displayName, percent: 100, finished: true,
        }).catch(() => {})
        const didSave = await onSave(verified.result, createResultId(), account.id)
        setSaved(didSave)
        setStage('done')
      } catch (reason) {
        submitted.current = false
        setError(reason instanceof Error ? reason.message : 'Could not verify this race result. You can retry.')
        setStage('error')
      }
    })()
  }, [account.id, displayName, onSave, race, run, stage])

  useEffect(() => {
    if (stage !== 'typing' || !passage) return
    const panel = passagePanel.current
    const next = nextCharacter.current
    if (!panel || !next) return
    const bounds = panel.getBoundingClientRect()
    const character = next.getBoundingClientRect()
    if (character.bottom > bounds.bottom) panel.scrollTop += character.bottom - bounds.bottom
    if (character.top < bounds.top) panel.scrollTop -= bounds.top - character.top
  }, [passage, run.input.length, stage])

  async function enterRace() {
    const name = displayName.trim()
    if (name.length < 2 || name.length > 24) {
      setError('Choose a display name of 2 to 24 characters.')
      return
    }
    setBusy(true)
    setError('')
    setPresentNames([])
    setProgress({})
    try {
      const settings = { difficulty, duration, passage: selectPassage(difficulty).id, displayName: name }
      const next = entry === 'quick' ? await quickMatch(settings)
        : entry === 'create' ? await createRoom(settings) : await joinRoom(code.trim(), name)
      applySnapshot(next)
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Could not join a live race.')
    } finally {
      setBusy(false)
    }
  }

  async function startRace() {
    if (!race) return
    setBusy(true)
    setError('')
    try { applySnapshot(await startRoomRace(race.id)) }
    catch (reason) { setError(reason instanceof Error ? reason.message : 'Could not start this room.') }
    finally { setBusy(false) }
  }

  async function cancelRace() {
    if (!race) return
    setBusy(true)
    try {
      await cancelWaitingRace(race.id)
      setRace(null)
      setStage('setup')
      setProgress({})
      setPresentNames([])
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Could not leave this waiting room.')
    } finally { setBusy(false) }
  }

  async function retryVerification() {
    if (!race || run.phase !== 'completed' || submitted.current) return
    submitted.current = false
    setStage('typing')
  }

  function changeInput(event: ChangeEvent<HTMLTextAreaElement>) {
    if (stage !== 'typing' || run.phase === 'completed') return
    const { value } = event.currentTarget
    const { inputType, data, isComposing } = event.nativeEvent as InputEvent
    if (isComposing || !acceptsEdit(run.input, value, inputType, data)) return
    const next = advance(run, performance.now(), value)
    if (next.input !== run.input && edits.current.length < 1200) {
      edits.current.push({ ms: next.elapsedMs, input: next.input })
    }
    runRef.current = next
    setRun(next)
  }

  function exitRace() {
    setRace(null)
    setStage('setup')
    setError('')
    setProgress({})
    setPresentNames([])
    setVerifiedResult(null)
    setSaved(null)
    onExit()
  }

  const liveResults = Object.values(progress).sort((a, b) => b.percent - a.percent)
  const selfProgress: RaceProgress | undefined = stage === 'typing' || stage === 'submitting' || stage === 'done'
    ? { playerKey: playerKey.current, displayName, percent: stage === 'done' ? 100 : Math.floor(run.input.length / (passage?.text.length ?? 1) * 100), finished: stage === 'done' }
    : undefined
  const hasSelf = liveResults.some(player => player.playerKey === playerKey.current)
  const leaderboard = [...liveResults.filter(player => player.playerKey !== playerKey.current), ...(selfProgress ? [selfProgress] : [])]
    .sort((a, b) => b.percent - a.percent || a.displayName.localeCompare(b.displayName))

  return (
    <section className="view-state online-race" aria-labelledby="online-race-title">
      <div className="online-race-heading">
        <div>
          <p className="eyebrow">Live online race</p>
          <h2 id="online-race-title">Every keystroke moves the pack.</h2>
          <p>Race on the same passage and settings. Your raw typing never leaves your device.</p>
        </div>
        {stage === 'setup' || stage === 'done' ? <button type="button" className="action" onClick={exitRace}><AppIcon name="arrowLeft" />Back to practice</button> : null}
      </div>

      {stage === 'setup' && <>
        <label className="online-name">Race display name <input value={displayName} maxLength={24} onChange={event => setDisplayName(event.target.value)} autoComplete="nickname" /></label>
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
        <div className="online-entry-options" role="group" aria-label="Choose how to find a race">
          <button type="button" aria-pressed={entry === 'quick'} onClick={() => setEntry('quick')}><AppIcon name="zap" />Quick match</button>
          <button type="button" aria-pressed={entry === 'create'} onClick={() => setEntry('create')}><AppIcon name="plus" />Create room</button>
          <button type="button" aria-pressed={entry === 'join'} onClick={() => setEntry('join')}><AppIcon name="users" />Join by code</button>
        </div>
        {entry === 'join' && <label className="online-name">Room code
          <input value={code} maxLength={8} autoCapitalize="characters" autoComplete="off" onChange={event => setCode(event.target.value.toUpperCase())} placeholder="A1B2C3D4" />
        </label>}
        {error && <p role="alert" className="inline-error">{error}</p>}
        <button type="button" className="action action-primary" disabled={busy} onClick={() => void enterRace()}>
          <AppIcon name="zap" />{busy ? 'Connecting…' : entry === 'quick' ? 'Find a race' : entry === 'create' ? 'Create room' : 'Join race'}
        </button>
        <p className="privacy-note">Google sign-in is required for online races so results and monthly player counts can be deduplicated across devices. Other players see your display name only.</p>
      </>}

      {stage === 'lobby' && race && <div className="online-lobby">
        {race.roomCode && <div className="room-code-panel"><span>Room code</span><strong>{race.roomCode}</strong><p>Share this code with the other racers.</p></div>}
        <p className="connection-state"><span aria-hidden="true" data-connected={connection === 'SUBSCRIBED'} />{connection === 'SUBSCRIBED' ? 'Connected to race room' : connection}</p>
        <h3>{race.mode === 'quick_match' ? 'Waiting for an opponent' : `Players in this room (${race.players.length}/6)`}</h3>
        <ul className="online-player-list">{race.players.map((player, index) => <li key={`${player.displayName}-${index}`}>
          <span>{player.displayName}{player.displayName === displayName ? ' (you)' : ''}</span><span>{presentNames.includes(player.displayName) ? 'Online' : 'Connecting'}</span>
        </li>)}</ul>
        {race.isHost && race.mode === 'room_code' && race.players.length > 1 && <button type="button" className="action action-primary" disabled={busy} onClick={() => void startRace()}>Start race</button>}
        {race.mode === 'quick_match' && <p>Matching players with the same passage, difficulty, and duration. The race starts automatically.</p>}
        {race.isHost && race.mode === 'room_code' && race.players.length === 1 && <p>Waiting for at least one other player to join.</p>}
        {error && <p role="alert" className="inline-error">{error}</p>}
        {race.status === 'waiting' && <button type="button" className="text-button" disabled={busy} onClick={() => void cancelRace()}>Cancel and leave room</button>}
      </div>}

      {stage === 'countdown' && race && <div className="online-countdown" aria-live="polite">
        <p>Room ready · {race.players.map(player => player.displayName).join(' vs ')}</p>
        <h3>Get ready…</h3>
        <p>{race.durationSeconds} seconds · {difficulties[race.difficulty]}</p>
      </div>}

      {stage === 'typing' && race && passage && <>
        <div className="online-race-summary">
          <p>Race in progress · <span>{connection === 'SUBSCRIBED' ? 'Live' : 'Reconnecting…'}</span></p>
          <dl className="test-metrics">
            <div><dt>Time remaining</dt><dd>{remaining} s</dd></div>
            <div><dt>Net WPM</dt><dd>{formatWpm(metrics.netWpm)}</dd></div>
            <div><dt>Accuracy</dt><dd>{formatAccuracy(metrics.accuracy)}</dd></div>
          </dl>
          <progress className="time-track" aria-label="Time remaining" value={remaining} max={race.durationSeconds} />
        </div>
        <section className="race-progress-panel" aria-label="Competitor progress">
          <h3>Race progress</h3>
          <ol>{leaderboard.map(player => <li key={player.playerKey}>
            <span>{player.displayName}{player.playerKey === playerKey.current ? ' (you)' : ''}</span>
            <progress aria-label={`${player.displayName} progress`} value={player.percent} max={100} />
            <span>{player.finished ? 'Finished' : `${player.percent}%`}</span>
          </li>)}</ol>
          {!hasSelf && <p>Waiting for your first keystroke…</p>}
        </section>
        <div className="test-passage" ref={passagePanel} onClick={() => typingField.current?.focus()}>
          <p className="visually-hidden" id="online-passage-text">{passage.text}</p>
          <div aria-hidden="true">{Array.from(passage.text, (character, index) => {
            const characterState = index >= run.input.length ? 'pending' : character === run.input[index] ? 'correct' : 'incorrect'
            const isNext = index === run.input.length
            return <span key={index} data-character={characterState} data-next={isNext || undefined} ref={isNext ? nextCharacter : undefined}>{character}</span>
          })}</div>
        </div>
        <label className="typing-label" htmlFor="online-typing-input">Type the passage</label>
        <p id="online-typing-instructions">The shared countdown starts everyone's timer. Only your character count and progress percentage are sent to the room.</p>
        <textarea id="online-typing-input" ref={typingField} aria-describedby="online-typing-instructions online-passage-text" rows={3}
          value={run.input} placeholder="Start typing when the race begins…" autoCapitalize="none" autoCorrect="off" autoComplete="off" spellCheck={false}
          onChange={changeInput} onPaste={event => event.preventDefault()} onDrop={event => event.preventDefault()} />
        <div className="race-progress-list" aria-label="Competitor progress summary">
          {leaderboard.map(player => <p key={player.playerKey}>{player.displayName}: {player.percent}%{player.finished ? ' — finished' : ''}</p>)}
        </div>
      </>}

      {stage === 'submitting' && <div className="online-countdown" role="status"><h3>Verifying race result…</h3><p>Your score is replayed on the server before it is saved.</p></div>}
      {stage === 'error' && <div className="online-countdown" role="alert">
        <h3>Could not verify this race</h3><p>{error}</p>
        <button type="button" className="action action-primary" onClick={() => void retryVerification()}>Retry verification</button>
      </div>}
      {stage === 'done' && verifiedResult && <section className="test-result online-result" aria-labelledby="online-result-title">
        <h3 id="online-result-title">Race complete</h3>
        <p>{race?.players.map(player => player.displayName).join(' · ')}</p>
        <dl className="test-metrics">
          <div className="result-score"><dt>Net WPM</dt><dd>{formatWpm(verifiedResult.netWpm)}</dd></div>
          <div><dt>Accuracy</dt><dd>{formatAccuracy(verifiedResult.accuracy)}</dd></div>
          <div><dt>Elapsed time</dt><dd>{(verifiedResult.elapsedMs / 1000).toFixed(2)} s</dd></div>
          <div><dt>Gross WPM</dt><dd>{formatWpm(verifiedResult.grossWpm)}</dd></div>
          <div><dt>Correct characters</dt><dd>{verifiedResult.correctChars}</dd></div>
          <div><dt>Incorrect characters</dt><dd>{verifiedResult.incorrectChars}</dd></div>
        </dl>
        <p>{saved ? 'Race verified and result saved to your account.' : 'Race verified. The result could not be saved to your account; try again from Progress when your connection returns.'}</p>
        <button type="button" className="action" onClick={exitRace}><AppIcon name="rotateCcw" />Race again</button>
        {passage && <ResultInsights passage={passage.text} edits={edits.current} elapsed={verifiedResult.elapsedMs} />}
      </section>}
      {error && stage !== 'setup' && stage !== 'error' && <p role="alert" className="inline-error">{error}</p>}
    </section>
  )
}
