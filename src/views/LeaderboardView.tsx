import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { leaderboardAction, loadLeaderboard, pageSize } from '../data/leaderboard'
import type { LeaderboardRow } from '../data/leaderboard'
import type { Account } from '../data/supabase'
import { difficulties } from '../typing/passages'
import { formatAccuracy, formatWpm } from '../typing/scoring'
import { AppIcon } from '../components/AppIcon'

function PublicIdentity({ onChange }: { onChange: () => void }) {
  const [alias, setAlias] = useState('')
  const [current, setCurrent] = useState('')
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(true)

  useEffect(() => {
    let active = true
    leaderboardAction({ action: 'profile' }).then(profile => {
      if (active) {
        setCurrent(profile.alias ?? '')
        setAlias(profile.alias ?? '')
      }
    }).catch(() => {
      if (active) setMessage('Could not load your leaderboard identity.')
    }).finally(() => { if (active) setBusy(false) })
    return () => { active = false }
  }, [])

  async function update(enabled: boolean) {
    setBusy(true)
    setMessage('')
    try {
      const profile = await leaderboardAction(enabled ? { action: 'optIn', alias: alias.trim() } : { action: 'optOut' })
      setCurrent(profile.alias ?? '')
      onChange()
      setMessage(enabled ? 'Leaderboard identity saved. You can start a ranked run from Test.'
        : 'Opted out. Your published scores are hidden.')
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Could not update your identity.')
    } finally {
      setBusy(false)
    }
  }

  return <form className="public-identity" onSubmit={(event: FormEvent) => { event.preventDefault(); void update(true) }}>
    <h2>Leaderboard identity</h2>
    <p>Choose a public pseudonym. Your email and personal history stay private.</p>
    <label>Public name <input value={alias} onChange={event => setAlias(event.target.value)} minLength={3} maxLength={24} required /></label>
    <button className="action" disabled={busy}><AppIcon name="save" />{current ? 'Update public name' : 'Opt in'}</button>
    {current && <button type="button" disabled={busy} onClick={() => void update(false)}>Opt out and hide scores</button>}
    {message && <p role="status">{message}</p>}
  </form>
}

export function LeaderboardView({ account, onSignIn }: { account: Account | null; onSignIn: () => void }) {
  const [difficulty, setDifficulty] = useState('')
  const [device, setDevice] = useState('')
  const [page, setPage] = useState(0)
  const [reload, setReload] = useState(0)
  const [data, setData] = useState<LeaderboardRow[] | null>(null)
  const [failed, setFailed] = useState(false)
  const [reportMessage, setReportMessage] = useState('')
  const [reporting, setReporting] = useState(false)

  useEffect(() => {
    let active = true
    setData(null)
    setFailed(false)
    loadLeaderboard(difficulty, device, page).then(rows => {
      if (active) setData(rows)
    }).catch(() => { if (active) setFailed(true) })
    return () => { active = false }
  }, [difficulty, device, page, reload])

  async function report(entry: string) {
    setReporting(true)
    setReportMessage('')
    try {
      await leaderboardAction({ action: 'report', entry })
      setReportMessage('Report received.')
      setReload(value => value + 1)
    } catch (error) {
      setReportMessage(error instanceof Error ? error.message : 'Could not report this score.')
    } finally {
      setReporting(false)
    }
  }

  return <section className="view-state leaderboard" aria-label="Global leaderboard">
    <div className="test-controls">
      <label>Difficulty <select value={difficulty} onChange={event => { setDifficulty(event.target.value); setPage(0) }}>
        <option value="">All difficulties</option>
        {Object.entries(difficulties).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
      </select></label>
      <label>Device <select value={device} onChange={event => { setDevice(event.target.value); setPage(0) }}>
        <option value="">All devices</option><option value="desktop">Desktop</option><option value="mobile">Mobile</option>
      </select></label>
    </div>
    {failed ? <div role="alert"><p>Could not load the leaderboard.</p><button type="button" onClick={() => setReload(value => value + 1)}>Retry</button></div>
      : !data ? <p role="status">Loading scores…</p>
      : !data.length ? <p>No ranked runs match these filters.</p>
      : <div className="score-table" role="region" aria-label="Score table" tabIndex={0}>
        <table><caption className="visually-hidden">Ranked typing scores</caption>
          <thead><tr>{['Rank', 'Player', 'Details', 'WPM', 'Accuracy', 'Time', 'Date', ...(account ? ['Report'] : [])].map(label =>
            <th scope="col" key={label}>{label}</th>)}</tr></thead>
          <tbody>{data.slice(0, pageSize).map((row, index) => <tr key={row.id}>
            <td>{page * pageSize + index + 1}</td><th scope="row">{row.alias}</th>
            <td className="score-details">{row.device} · {row.difficulty}</td>
            <td>{formatWpm(row.net_wpm)}</td><td>{formatAccuracy(row.accuracy)}</td>
            <td>{(row.elapsed_ms / 1000).toFixed(1)} s</td>
            <td><time dateTime={row.created_at}>{new Date(row.created_at).toLocaleDateString()}</time></td>
            {account && <td><button type="button" disabled={reporting} aria-label={`Report ${row.alias}, rank ${page * pageSize + index + 1}`} onClick={() => void report(row.id)}>Report</button></td>}
          </tr>)}</tbody>
        </table>
      </div>}
    {(page > 0 || (data?.length ?? 0) > pageSize) && <div className="pagination">
      <button type="button" disabled={page === 0} onClick={() => setPage(page - 1)}><AppIcon name="chevronLeft" />Previous page</button>
      <span>Page {page + 1}</span>
      <button type="button" disabled={!data || data.length <= pageSize} onClick={() => setPage(page + 1)}>Next page<AppIcon name="chevronRight" /></button>
    </div>}
    {reportMessage && <p role="status">{reportMessage}</p>}
    {account ? <PublicIdentity key={account.id} onChange={() => { setPage(0); setReload(value => value + 1) }} /> : <button className="action" type="button" onClick={onSignIn}><AppIcon name="logIn" />Sign in to join the leaderboard</button>}
  </section>
}
