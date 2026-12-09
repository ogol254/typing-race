import type { SavedResult } from '../data/results'
import { selectProgress } from '../data/progress'
import { formatAccuracy, formatWpm } from '../typing/scoring'

export function ProgressView({ results, loading, error, onRetry, onBackToTest }: {
  results: SavedResult[]
  loading: boolean
  error: string | null
  onRetry: () => void
  onBackToTest: () => void
}) {
  const summary = selectProgress(results)

  return (
    <section className="view-state progress-view" aria-labelledby="history-title" aria-busy={loading}>
      <h2 id="history-title">Result history</h2>
      {loading && <p role="status">Loading your saved results…</p>}
      {!loading && error && (
        <div role="alert" className="progress-error">
          <p>{error}</p>
          <button type="button" className="action" onClick={onRetry}>Retry loading history</button>
        </div>
      )}
      {!loading && !error && summary.totalTests === 0 && (
        <div>
          <p>No saved results are available yet. Sign in and save a completed test to build your history.</p>
          <button type="button" className="action" onClick={onBackToTest}>Back to Test</button>
        </div>
      )}
      {!loading && summary.totalTests > 0 && (
        <>
          <section aria-labelledby="summary-title">
            <h3 id="summary-title">Summary</h3>
            <dl className="progress-summary">
              <div><dt>Total tests</dt><dd>{summary.totalTests}</dd></div>
              <div><dt>Best net WPM</dt><dd>{formatWpm(summary.bestNetWpm!)}</dd></div>
              <div><dt>Average net WPM</dt><dd>{formatWpm(summary.averageNetWpm!)}</dd></div>
              <div><dt>Latest accuracy</dt><dd>{formatAccuracy(summary.latestAccuracy!)}</dd></div>
            </dl>
          </section>
          <section className="progress-trend" aria-labelledby="trend-title">
            <h3 id="trend-title">Net WPM trend</h3>
            <p>Text equivalent: {summary.chronologicalResults.map(result =>
              `${new Date(result.createdAt).toLocaleDateString()}: ${formatWpm(result.netWpm)} WPM`,
            ).join('; ')}.</p>
            <ol aria-label="Chronological net WPM trend">
              {summary.chronologicalResults.map(result => (
                <li key={result.id}><time dateTime={result.createdAt}>{new Date(result.createdAt).toLocaleDateString()}</time>: {formatWpm(result.netWpm)} net WPM</li>
              ))}
            </ol>
          </section>
          <section aria-labelledby="sessions-title">
            <h3 id="sessions-title">Sessions</h3>
            <ol className="result-history" aria-label="Session list">
              {[...summary.chronologicalResults].reverse().map(result => (
                <li key={result.id}>
                  <strong>{formatWpm(result.netWpm)} net WPM</strong>
                  <span>{formatAccuracy(result.accuracy)} accuracy</span>
                  <span>{result.difficulty}, {result.durationSeconds}s</span>
                  <time dateTime={result.createdAt}>{new Date(result.createdAt).toLocaleString()}</time>
                </li>
              ))}
            </ol>
          </section>
        </>
      )}
      {(!loading && summary.totalTests > 0 || error) && (
        <button type="button" className="action" onClick={onBackToTest}>Back to Test</button>
      )}
    </section>
  )
}
