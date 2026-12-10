import type { Difficulty, Passage } from './passages.ts'
import { score } from './scoring.ts'
import type { Score } from './scoring.ts'

export const durations = [15, 30, 60] as const
export type Duration = typeof durations[number]

export type TestResult = Score & Readonly<{
  passageId: string
  difficulty: Difficulty
  durationSeconds: Duration
  elapsedMs: number
}>

type RunDetails = Readonly<{
  passage: Passage
  durationSeconds: Duration
  input: string
  elapsedMs: number
}>

export type Run = RunDetails & (
  | Readonly<{ phase: 'ready' }>
  | Readonly<{ phase: 'running'; startedAt: number }>
  | Readonly<{ phase: 'completed'; result: TestResult }>
)

export function createRun(passage: Passage, durationSeconds: Duration): Run {
  return { phase: 'ready', passage, durationSeconds, input: '', elapsedMs: 0 }
}

/** Start a synchronized race clock before the first character is typed. */
export function createTimedRun(passage: Passage, durationSeconds: Duration, startedAt: number): Run {
  return { phase: 'running', passage, durationSeconds, input: '', elapsedMs: 0, startedAt }
}

// The caller supplies a monotonic timestamp and only passes accepted edits.
export function advance(run: Run, now: number, edit?: string): Run {
  if (run.phase === 'completed') return run
  if (run.phase === 'ready' && !edit) return run

  const startedAt = run.phase === 'running' ? run.startedAt : now
  const limit = run.durationSeconds * 1000
  const elapsedMs = Math.min(limit, Math.max(0, now - startedAt))
  const input = elapsedMs === limit ? run.input : (edit ?? run.input).slice(0, run.passage.text.length)
  const details = { passage: run.passage, durationSeconds: run.durationSeconds, input, elapsedMs }

  if (elapsedMs === limit || input.length === run.passage.text.length) {
    const result = Object.freeze({
      ...score(run.passage.text, input, elapsedMs),
      passageId: run.passage.id,
      difficulty: run.passage.difficulty,
      durationSeconds: run.durationSeconds,
      elapsedMs,
    })
    return { ...details, phase: 'completed', result }
  }

  return { ...details, phase: 'running', startedAt }
}
