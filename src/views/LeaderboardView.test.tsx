import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import { LeaderboardView } from './LeaderboardView'
import { loadLeaderboard, leaderboardAction } from '../data/leaderboard'

vi.mock('../data/leaderboard', () => ({ loadLeaderboard: vi.fn(), leaderboardAction: vi.fn(async () => ({})), pageSize: 10 }))

const rows = Array.from({ length: 11 }, (_, i) => ({
  id: String(i), alias: 'Fern Racer', difficulty: 'hard', device: 'desktop',
  net_wpm: 72, accuracy: 98, elapsed_ms: 15000, created_at: '2026-12-09T00:00:00Z',
}))

it('loads real rows, paginates, and resets the page when a filter changes', async () => {
  vi.mocked(loadLeaderboard).mockResolvedValueOnce(rows).mockResolvedValue([])
  render(<LeaderboardView account={null} onSignIn={() => {}} />)
  expect(screen.getByRole('status')).toHaveTextContent('Loading')
  expect(await screen.findAllByText('Fern Racer')).toHaveLength(10)
  fireEvent.click(screen.getByRole('button', { name: 'Next page' }))
  await waitFor(() => expect(loadLeaderboard).toHaveBeenLastCalledWith('', '', 1))
  fireEvent.change(screen.getByLabelText('Device'), { target: { value: 'desktop' } })
  await waitFor(() => expect(loadLeaderboard).toHaveBeenLastCalledWith('', 'desktop', 0))
  expect(await screen.findByText(/No ranked runs/)).toBeVisible()
})

it('recovers from a failed load and reports a score as a signed-in player', async () => {
  vi.mocked(loadLeaderboard).mockRejectedValueOnce(new Error()).mockResolvedValue(rows.slice(0, 1))
  vi.mocked(leaderboardAction).mockResolvedValue({})
  render(<LeaderboardView account={{ id: 'player', email: null }} onSignIn={() => {}} />)
  expect(await screen.findByRole('alert')).toHaveTextContent('Could not load')
  fireEvent.click(screen.getByRole('button', { name: 'Retry' }))
  fireEvent.click(await screen.findByRole('button', { name: /Report Fern Racer/ }))
  expect(await screen.findByText('Report received.')).toBeVisible()
  expect(leaderboardAction).toHaveBeenCalledWith({ action: 'report', entry: '0' })
})

it('opts in and withdraws the public identity without exposing the account email', async () => {
  vi.mocked(loadLeaderboard).mockResolvedValue([])
  vi.mocked(leaderboardAction).mockReset()
  vi.mocked(leaderboardAction).mockResolvedValueOnce({}).mockResolvedValueOnce({ alias: 'Fern' }).mockResolvedValueOnce({})
  render(<LeaderboardView account={{ id: 'player', email: 'secret@example.invalid' }} onSignIn={() => {}} />)
  const optIn = await screen.findByRole('button', { name: 'Opt in' })
  await waitFor(() => expect(optIn).toBeEnabled())
  fireEvent.change(screen.getByLabelText('Public name'), { target: { value: 'Fern' } })
  fireEvent.click(optIn)
  expect(await screen.findByText(/Leaderboard identity saved/)).toBeVisible()
  expect(leaderboardAction).toHaveBeenCalledWith({ action: 'optIn', alias: 'Fern' })
  expect(screen.queryByText('secret@example.invalid')).not.toBeInTheDocument()
  fireEvent.click(screen.getByRole('button', { name: 'Opt out and hide scores' }))
  expect(await screen.findByText(/Opted out/)).toBeVisible()
  expect(leaderboardAction).toHaveBeenCalledWith({ action: 'optOut' })
})
