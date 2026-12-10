import { advance, createRun, createTimedRun } from './engine.ts'
import type { Duration } from './engine.ts'
import { acceptsEdit, editSpan } from './input.ts'
import type { Passage } from './passages.ts'
import { score } from './scoring.ts'

export const maxEvents = 1200
export type Edit = { ms: number; input: string }

export function replay(passage: Passage, duration: Duration, events: unknown, elapsed: number) {
  if (!Number.isFinite(elapsed) || elapsed < 1 || elapsed > duration * 1000 ||
      !Array.isArray(events) || !events.length || events.length > maxEvents) return null
  let run = createRun(passage, duration)
  for (const event of events) {
    if (!event || typeof event !== 'object' || Object.keys(event).length !== 2 || !Number.isFinite(event.ms) ||
        event.ms < run.elapsedMs || event.ms > elapsed || event.ms >= duration * 1000 ||
        (run.phase === 'ready' && event.ms !== 0) || run.phase === 'completed' ||
        typeof event.input !== 'string' || event.input.length > passage.text.length ||
        !acceptsEdit(run.input, event.input, '')) return null
    run = advance(run, event.ms, event.input)
  }
  run = advance(run, elapsed)
  return run.phase === 'completed' && run.elapsedMs === elapsed && run.input.length > 0 ? run.result : null
}

/** Replays a live race from its shared start timestamp, including each player's start delay. */
export function replayRace(passage: Passage, duration: Duration, events: unknown, elapsed: number) {
  if (!Number.isFinite(elapsed) || elapsed < 1 || elapsed > duration * 1000 ||
      !Array.isArray(events) || !events.length || events.length > maxEvents) return null
  let run = createTimedRun(passage, duration, 0)
  for (const event of events) {
    if (!event || typeof event !== 'object' || Object.keys(event).length !== 2 || !Number.isFinite(event.ms) ||
        event.ms < run.elapsedMs || event.ms > elapsed || event.ms >= duration * 1000 ||
        run.phase !== 'running' || typeof event.input !== 'string' || event.input.length > passage.text.length ||
        !acceptsEdit(run.input, event.input, '')) return null
    run = advance(run, event.ms, event.input)
  }
  run = advance(run, elapsed)
  return run.phase === 'completed' && run.elapsedMs === elapsed && run.input.length > 0 ? run.result : null
}

export function summarizeEdits(passage: string, edits: Edit[], elapsed: number) {
  const misses = new Map<string, number>()
  const pacing = []
  let previous = ''
  for (const { input } of edits) {
    const { start, inserted } = editSpan(previous, input)
    const expected = passage[start]
    if (inserted && expected && inserted !== expected) {
      misses.set(expected, (misses.get(expected) ?? 0) + 1)
    }
    previous = input
  }
  let cursor = 0
  let lastCorrect = 0
  for (let start = 0; start < elapsed; start += 5000) {
    const end = Math.min(start + 5000, elapsed)
    while (cursor < edits.length && edits[cursor].ms <= end) cursor++
    const correct = score(passage, edits[cursor - 1]?.input ?? '', end).correctChars
    pacing.push({ end: end / 1000, wpm: Math.max(0, correct - lastCorrect) * 12000 / (end - start) })
    lastCorrect = correct
  }
  return { pacing, misses: [...misses].sort((a, b) => b[1] - a[1]).slice(0, 5) }
}
