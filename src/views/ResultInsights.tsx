import { formatWpm } from '../typing/scoring'
import { maxEvents, summarizeEdits } from '../typing/telemetry'
import type { Edit } from '../typing/telemetry'
import { AppIcon } from '../components/AppIcon'

export function ResultInsights({ passage, edits, elapsed }: { passage: string; edits: Edit[]; elapsed: number }) {
  if (!edits.length || edits.length > maxEvents || elapsed <= 0) return <p>Pacing and missed-key insights are unavailable for this result.</p>
  const { pacing, misses } = summarizeEdits(passage, edits, elapsed)
  const scale = Math.max(1, ...pacing.map(point => point.wpm))
  return <div className="result-insights">
    <section className="insight-panel">
      <h3><AppIcon name="chart" />Pacing</h3>
      <p>Net WPM per interval, up to five seconds each.</p>
      <ol className="pacing-chart">
        {pacing.map(point => <li key={point.end}>
          <span>{formatWpm(point.wpm)}<span className="visually-hidden"> WPM</span></span>
          <span className="pacing-track" aria-hidden="true"><span style={{ height: `${point.wpm / scale * 100}%` }} /></span>
          <span>{Number(point.end.toFixed(2))} s</span>
        </li>)}
      </ol>
    </section>
    <section className="insight-panel">
      <h3><AppIcon name="scanText" />Most missed keys</h3>
      {misses.length ? <ul className="missed-keys">{misses.map(([key, count]) => <li key={key}>
        <kbd>{key === ' ' ? 'Space' : key}</kbd> {count} {count === 1 ? 'miss' : 'misses'}
      </li>)}</ul> : <p>No missed keys recorded.</p>}
    </section>
  </div>
}
