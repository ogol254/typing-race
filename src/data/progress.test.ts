import { describe, expect, it } from 'vitest'
import { recommendPractice, selectProgress } from './progress'
import type { SavedResult } from './results'

const result = (id: string, createdAt: string, netWpm: number, accuracy: number): SavedResult => ({
  id,
  createdAt,
  difficulty: 'medium',
  durationSeconds: 30,
  elapsedMs: 30_000,
  grossWpm: netWpm + 5,
  netWpm,
  accuracy,
  correctChars: 50,
  incorrectChars: 5,
  passageId: 'medium-market',
})

describe('selectProgress', () => {
  it('returns an empty summary and ordered list for empty history', () => {
    expect(selectProgress([])).toEqual({
      totalTests: 0,
      bestNetWpm: null,
      averageNetWpm: null,
      latestAccuracy: null,
      chronologicalResults: [],
    })
  })

  it('calculates summary values for a single result', () => {
    expect(selectProgress([result('one', '2026-12-08T12:00:00.000Z', 31, 92.4)])).toMatchObject({
      totalTests: 1,
      bestNetWpm: 31,
      averageNetWpm: 31,
      latestAccuracy: 92.4,
    })
  })

  it('summarizes multiple results and sorts the trend oldest to newest', () => {
    const newest = result('new', '2026-12-09T12:00:00.000Z', 42, 98)
    const oldest = result('old', '2026-12-07T12:00:00.000Z', 20, 75)
    const middle = result('middle', '2026-12-08T12:00:00.000Z', 31, 88)

    expect(selectProgress([newest, oldest, middle])).toEqual({
      totalTests: 3,
      bestNetWpm: 42,
      averageNetWpm: 31,
      latestAccuracy: 98,
      chronologicalResults: [oldest, middle, newest],
    })
  })
})

describe('recommendPractice', () => {
  it('uses a neutral medium suggestion before the account has saved runs', () => {
    expect(recommendPractice([])).toMatchObject({ difficulty: 'medium', focus: 'balanced' })
  })

  it('prioritizes accuracy when recent accuracy is low', () => {
    expect(recommendPractice([
      result('one', '2026-12-09T12:00:00.000Z', 42, 88),
      result('two', '2026-12-08T12:00:00.000Z', 44, 89),
    ])).toMatchObject({ difficulty: 'easy', focus: 'accuracy' })
  })

  it('uses easier passages to develop pace when accuracy is already strong', () => {
    expect(recommendPractice([
      result('one', '2026-12-09T12:00:00.000Z', 24, 95),
      result('two', '2026-12-08T12:00:00.000Z', 28, 96),
    ])).toMatchObject({ difficulty: 'easy', focus: 'speed' })
  })

  it('suggests hard passages only when both recent pace and accuracy are strong', () => {
    expect(recommendPractice([
      result('one', '2026-12-09T12:00:00.000Z', 48, 98),
      result('two', '2026-12-08T12:00:00.000Z', 45, 97),
    ])).toMatchObject({ difficulty: 'hard', focus: 'complexity' })
  })

  it('only weighs the five most recent runs', () => {
    const runs = [
      ...Array.from({ length: 5 }, (_, index) => result(`recent-${index}`, `2026-12-0${index + 5}T12:00:00.000Z`, 50, 98)),
      result('old', '2026-11-01T12:00:00.000Z', 10, 60),
    ]
    expect(recommendPractice(runs)).toMatchObject({ difficulty: 'hard', focus: 'complexity' })
  })
})
