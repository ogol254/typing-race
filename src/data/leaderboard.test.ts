import { beforeEach, expect, it, vi } from 'vitest'
import { leaderboardAction, loadLeaderboard } from './leaderboard'

const { from, invoke } = vi.hoisted(() => ({ from: vi.fn(), invoke: vi.fn() }))
vi.mock('./supabase', () => ({ supabase: { from, functions: { invoke } } }))

const query = { select: vi.fn(), eq: vi.fn(), order: vi.fn(), range: vi.fn() }
const score = {
  id: '00000000-0000-4000-8000-000000000001', alias: 'Fern', difficulty: 'medium', device: 'mobile',
  net_wpm: 72, accuracy: 95, elapsed_ms: 15000, created_at: '2026-12-09T00:00:00Z',
}

beforeEach(() => {
  vi.clearAllMocks()
  from.mockReturnValue(query)
  query.select.mockReturnValue(query)
  query.eq.mockReturnValue(query)
  query.order.mockReturnValue(query)
})

it('filters and deterministically orders the safe projection with one lookahead row', async () => {
  query.range.mockResolvedValue({ data: [score], error: null })
  await expect(loadLeaderboard('medium', 'mobile', 1)).resolves.toEqual([score])
  expect(from).toHaveBeenCalledWith('leaderboard_scores')
  expect(query.eq.mock.calls).toEqual([['difficulty', 'medium'], ['device', 'mobile']])
  expect(query.order.mock.calls.map(([column]) => column)).toEqual(['net_wpm', 'accuracy', 'created_at', 'id'])
  expect(query.range).toHaveBeenCalledWith(10, 20)
})

it('rejects out-of-contract data instead of rendering corrupt scores', async () => {
  query.range.mockResolvedValue({ data: [{ ...score, accuracy: 101 }], error: null })
  await expect(loadLeaderboard('', '', 0)).rejects.toThrow('Invalid leaderboard data.')
})

it('bounds the function call and rejects unexpected tokens', async () => {
  invoke.mockResolvedValue({ data: { token: 'invalid' }, error: null })
  const body = { action: 'issue', difficulty: 'medium', duration: 30, passage: 'medium-market', device: 'desktop' } as const
  await expect(leaderboardAction(body)).rejects.toThrow('Invalid leaderboard response.')
  expect(invoke).toHaveBeenCalledWith('leaderboard', { body, timeout: 10000 })
})

it('surfaces an actionable rejection and handles unavailable service', async () => {
  invoke.mockResolvedValueOnce({ error: { context: Response.json({ error: 'Choose a public name.' }, { status: 409 }) } })
    .mockResolvedValueOnce({ error: new Error() })
  await expect(leaderboardAction({ action: 'profile' })).rejects.toThrow('Choose a public name.')
  await expect(leaderboardAction({ action: 'profile' })).rejects.toThrow('Check your connection')
})
