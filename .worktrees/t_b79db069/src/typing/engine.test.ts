import { expect, it } from 'vitest'
import { advance, createRun } from './engine'
import { formatAccuracy, formatWpm, score } from './scoring'

const passage = { id: 'test', difficulty: 'medium', text: 'abc' } as const
const ready = () => createRun(passage, 15)

it('stays ready until input is accepted, then uses the first timestamp', () => {
  const run = ready()
  expect(advance(run, 8000)).toBe(run)
  expect(advance(run, 9000, '')).toBe(run)
  const running = advance(run, 10000, 'x')
  expect(running).toMatchObject({ phase: 'running', startedAt: 10000, elapsedMs: 0 })
  expect(advance(running, 11000, '')).toMatchObject({ phase: 'running', input: '', elapsedMs: 1000 })
})

it('clamps late ticks, excludes deadline input, and freezes the result', () => {
  const running = advance(ready(), 1000, 'a')
  expect(advance(running, 15999).phase).toBe('running')
  const completed = advance(running, 17000, 'ab')
  expect(completed).toMatchObject({
    phase: 'completed', input: 'a',
    result: { elapsedMs: 15000, durationSeconds: 15, passageId: 'test', difficulty: 'medium', correctChars: 1 },
  })
  if (completed.phase !== 'completed') throw new Error('Expected completion')
  expect(Object.isFrozen(completed.result)).toBe(true)
  expect(advance(completed, 18000, '')).toBe(completed)
})

it('finishes at the actual passage completion time and counts corrected input', () => {
  const running = advance(ready(), 320, 'x')
  const corrected = advance(running, 500, 'a')
  const completed = advance(advance(corrected, 750, 'ab'), 1320, 'abx')
  expect(completed).toMatchObject({
    phase: 'completed',
    result: { elapsedMs: 1000, correctChars: 2, incorrectChars: 1, grossWpm: 36, netWpm: 24 },
  })
})

it('scores committed positions and rounds only for display', () => {
  const metrics = score('abcdef', 'abcx', 7000)
  expect(metrics).toMatchObject({ correctChars: 3, incorrectChars: 1, accuracy: 75 })
  expect(metrics.grossWpm).toBeCloseTo(48 / 7)
  expect(metrics.netWpm).toBeCloseTo(36 / 7)
  expect(formatWpm(metrics.grossWpm)).toBe('7')
  expect(formatAccuracy(score('abc', 'abx', 1000).accuracy)).toBe('66.7%')
  expect(score('abc', '', 15000)).toEqual({
    correctChars: 0, incorrectChars: 0, grossWpm: 0, netWpm: 0, accuracy: 100,
  })
  expect(score('abc', 'a', 0)).toMatchObject({ grossWpm: 0, netWpm: 0, accuracy: 100 })
  expect(score('abc', 'x', 1000).netWpm).toBe(0)
})
