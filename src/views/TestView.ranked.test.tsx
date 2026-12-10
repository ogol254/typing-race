import { act, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { TestView } from './TestView'
import { leaderboardAction } from '../data/leaderboard'

vi.mock('../data/leaderboard', () => ({ leaderboardAction: vi.fn() }))
afterEach(() => vi.useRealTimers())

it('requires a token before recording a ranked run and publishes only on explicit request', async () => {
  vi.useFakeTimers({ toFake: ['performance', 'setInterval', 'clearInterval'] })
  vi.mocked(leaderboardAction).mockResolvedValueOnce({ token: 'ranked-token' }).mockResolvedValueOnce({})
  render(<TestView account={{ id: 'signed-in', email: null }} />)
  await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Prepare ranked run' })) })
  expect(leaderboardAction).toHaveBeenCalledWith(expect.objectContaining({ action: 'issue', difficulty: 'medium', duration: 30 }))
  fireEvent.input(screen.getByRole('textbox'), { target: { value: 'A' }, inputType: 'insertText' })
  act(() => { vi.advanceTimersByTime(30000) })
  expect(leaderboardAction).toHaveBeenCalledTimes(1)
  await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Publish ranked score' })) })
  expect(leaderboardAction).toHaveBeenLastCalledWith({
    action: 'submit', token: 'ranked-token', elapsed: 30000, events: [{ ms: 0, input: 'A' }],
  })
  expect(screen.getByText('Published to the leaderboard.')).toBeVisible()
})
