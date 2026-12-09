import type { SavedResult } from './results'

export type ProgressSummary = Readonly<{
  totalTests: number
  bestNetWpm: number | null
  averageNetWpm: number | null
  latestAccuracy: number | null
  chronologicalResults: SavedResult[]
}>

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
