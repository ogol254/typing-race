import { expect, it } from 'vitest'
import { replay, replayRace, summarizeEdits } from './telemetry'
import { selectPassage } from './passages'

const passage = selectPassage('medium')
const edits = [{ ms: 0, input: 'X' }, { ms: 200, input: '' }, { ms: 400, input: 'A' }]

it('replays accepted edits and computes a score from the canonical passage', () => {
  expect(replay(passage, 15, edits, 15000)).toMatchObject({ correctChars: 1, incorrectChars: 0, netWpm: 0.8 })
})

it('rejects malformed, oversized, out-of-order and incomplete submissions', () => {
  for (const invalid of [[], [{ ms: 0, input: 'ABC' }], [...edits, { ms: 100, input: 'At' }],
    [...edits, { ms: 15000, input: 'At' }], Array(1201).fill(edits[0]), [null]]) {
    expect(replay(passage, 15, invalid, 15000)).toBeNull()
  }
  expect(replay(passage, 15, edits, 1000)).toBeNull()
})

it('retains corrected misses and reports measured pacing intervals', () => {
  expect(summarizeEdits(passage.text, edits, 15000)).toEqual({
    pacing: [{ end: 5, wpm: 2.4 }, { end: 10, wpm: 0 }, { end: 15, wpm: 0 }],
    misses: [['A', 1]],
  })
})

it('does not count shifted characters after a selection deletion as missed keys', () => {
  const edits = ['A', 'At', 'At ', 'At t', 'A t'].map((input, ms) => ({ input, ms }))
  expect(summarizeEdits('At the', edits, 1000).misses).toEqual([])
})

it('rejects telemetry events with fields outside the edit schema', () => {
  expect(replay(passage, 15, [{ ms: 0, input: 'A', score: 999 }], 15000)).toBeNull()
})

it('scores live racers from the shared start, including time spent before their first key', () => {
  const short = { id: 'short', difficulty: 'easy' as const, text: 'Cat' }
  expect(replayRace(short, 30, [
    { ms: 1_000, input: 'C' }, { ms: 2_000, input: 'Ca' }, { ms: 10_000, input: 'Cat' },
  ], 10_000)).toMatchObject({ elapsedMs: 10_000, correctChars: 3, netWpm: 3.6 })
})

it('rejects empty, malformed, deadline, incorrect, and oversized live-race telemetry', () => {
  const short = { id: 'short', difficulty: 'easy' as const, text: 'Cat' }
  expect(replayRace(short, 15, [], 15_000)).toBeNull()
  expect(replayRace(short, 15, [{ ms: 0, input: 'C', extra: true }], 1_000)).toBeNull()
  expect(replayRace(short, 15, [{ ms: 15_000, input: 'C' }], 15_000)).toBeNull()
  expect(replayRace(short, 15, [{ ms: 0, input: 'X' }], 1_000)).toBeNull()
  expect(replayRace(short, 15, [{ ms: 0, input: 'C' }], 1_000)).toBeNull()
})
