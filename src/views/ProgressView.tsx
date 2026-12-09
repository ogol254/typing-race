import type { SavedResult } from '../data/results'
import { formatAccuracy, formatWpm } from '../typing/scoring'

export function ProgressView({ results, loading, onBackToTest }: {
  results: SavedResult[]
  loading: boolean
  onBackToTest: () => void
}) {
  return (
    <section className="view-state" aria-labelledby="history-title">
      <h2 id="history-title">Result history</h2>
      {loading ? <p role="status">Loading your saved results…</p>
        : !results.length ? <p>No saved results are available yet. Sign in and save a completed test to build your history.</p>
          : <ol className="result-history">{results.map(result => (
            <li key={result.id}>
              <strong>{formatWpm(result.netWpm)} net WPM</strong>
              <span>{formatAccuracy(result.accuracy)} accuracy</span>
              <span>{result.difficulty}, {result.durationSeconds}s</span>
              <time dateTime={result.createdAt}>{new Date(result.createdAt).toLocaleString()}</time>
            </li>
          ))}</ol>}
      <button type="button" className="action" onClick={onBackToTest}>Back to Test</button>
    </section>
  )
}
