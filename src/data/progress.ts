import type { SavedResult } from './results'

export type ProgressSummary = Readonly<{
  totalTests: number
  bestNetWpm: number | null
  averageNetWpm: number | null
  latestAccuracy: number | null
  chronologicalResults: SavedResult[]
}>

export type PracticeRecommendation = Readonly<{
  difficulty: SavedResult['difficulty']
  focus: 'accuracy' | 'speed' | 'complexity' | 'balanced'
  message: string
}>

/** Suggest a practice level from recent saved runs without changing competitive scoring. */
export function recommendPractice(results: readonly SavedResult[]): PracticeRecommendation {
  const recent = [...results]
    .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt))
    .slice(0, 5)

  if (recent.length === 0) {
    return { difficulty: 'medium', focus: 'balanced', message: 'Complete a few tests to personalize your practice.' }
  }

  const averageAccuracy = recent.reduce((total, result) => total + result.accuracy, 0) / recent.length
  const averageWpm = recent.reduce((total, result) => total + result.netWpm, 0) / recent.length

  if (averageAccuracy < 90) {
    return { difficulty: 'easy', focus: 'accuracy', message: 'Build accuracy with a lighter passage. Slow down and aim for clean runs.' }
  }
  if (averageWpm < 30) {
    return { difficulty: 'easy', focus: 'speed', message: 'Build a steady rhythm on a lighter passage before increasing pace.' }
  }
  if (averageAccuracy >= 97 && averageWpm >= 45) {
    return { difficulty: 'hard', focus: 'complexity', message: 'Your recent runs are consistent. Try a harder passage for a new challenge.' }
  }
  return { difficulty: 'medium', focus: 'balanced', message: 'Keep building a balance of pace and accuracy.' }
}

export function selectProgress(results: readonly SavedResult[]): ProgressSummary {
  const chronologicalResults = [...results].sort((a, b) => {
    const byDate = Date.parse(a.createdAt) - Date.parse(b.createdAt)
    return byDate || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0)
  })
  if (chronologicalResults.length === 0) {
    return { totalTests: 0, bestNetWpm: null, averageNetWpm: null, latestAccuracy: null, chronologicalResults }
  }
  const newest = chronologicalResults[chronologicalResults.length - 1]
  const netWpmTotal = chronologicalResults.reduce((total, result) => total + result.netWpm, 0)

  return {
    totalTests: chronologicalResults.length,
    bestNetWpm: Math.max(...chronologicalResults.map(result => result.netWpm)),
    averageNetWpm: netWpmTotal / chronologicalResults.length,
    latestAccuracy: newest.accuracy,
    chronologicalResults,
  }
}
