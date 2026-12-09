import { act, fireEvent, render, screen, within } from '@testing-library/react'
import { beforeEach, expect, it, vi } from 'vitest'
import { App } from './App'
import { loadResults, saveResult } from './data/supabase'
import { ThemeProvider } from './theme/ThemeProvider'

const { auth, query, from, unsubscribe } = vi.hoisted(() => {
  vi.stubEnv('VITE_SUPABASE_URL', 'https://typing-race.invalid')
  vi.stubEnv('VITE_SUPABASE_PUBLISHABLE_KEY', 'test-key')
  const unsubscribe = vi.fn()
  const auth = {
    getUser: vi.fn(),
    onAuthStateChange: vi.fn<
      (callback: (event: string, session: { user: { id: string; email?: string } } | null) => void) =>
        { data: { subscription: { unsubscribe: typeof unsubscribe } } }
    >(),
    signInWithOAuth: vi.fn(),
    signOut: vi.fn(),
  }
  const query = {
    select: vi.fn(),
    eq: vi.fn(),
    order: vi.fn(),
    insert: vi.fn(),
    limit: vi.fn(),
    single: vi.fn(),
  }
  return { auth, query, from: vi.fn(() => query), unsubscribe }
})

vi.mock('@supabase/supabase-js', async importOriginal => ({
  ...await importOriginal<typeof import('@supabase/supabase-js')>(),
  createClient: () => ({ auth, from }),
}))

const account = { id: '996f0d6d-0773-4c4b-9a7d-d10d0236c314', email: 'first@example.invalid' }
const otherAccount = { id: 'a6a45504-1668-4a34-bfc7-a87a07091420' }
const row = {
  id: '2fc45504-1668-4a34-bfc7-a87a07091420',
  user_id: account.id,
  created_at: '2026-12-09T17:00:00.000Z',
  schema_version: 1,
  difficulty: 'medium',
  duration_seconds: 30,
  elapsed_ms: 12000,
  gross_wpm: 40,
  net_wpm: 35,
  accuracy: 87.5,
  correct_chars: 42,
  incorrect_chars: 6,
  passage_id: 'medium-market',
}

beforeEach(() => {
  vi.clearAllMocks()
  auth.getUser.mockReset().mockResolvedValue({ data: { user: account }, error: null })
  auth.onAuthStateChange.mockReturnValue({ data: { subscription: { unsubscribe } } })
  auth.signInWithOAuth.mockReset().mockResolvedValue({ error: null })
  auth.signOut.mockReset().mockResolvedValue({ error: null })
  query.select.mockReturnValue(query)
  query.eq.mockReturnValue(query)
  query.order.mockReturnValue(query)
  query.insert.mockReturnValue(query)
  query.limit.mockReset().mockResolvedValue({ data: [], error: null })
  query.single.mockReset()
})

function renderApp() {
  return render(<ThemeProvider><App /></ThemeProvider>)
}

function emitAuth(event: string, user?: { id: string; email?: string }) {
  act(() => auth.onAuthStateChange.mock.calls[0][0](event, user ? { user } : null))
}

function showProgress() {
  fireEvent.click(screen.getByRole('button', { name: 'Progress' }))
}

it('shows a recoverable history error and retries the current account query', async () => {
  query.limit.mockResolvedValueOnce({ data: null, error: { message: 'History unavailable' } })
  query.limit.mockResolvedValueOnce({ data: [row], error: null })
  renderApp()
  await screen.findByText(account.email)
  showProgress()
  expect(await screen.findByRole('alert')).toHaveTextContent('History unavailable')
  fireEvent.click(screen.getByRole('button', { name: 'Retry loading history' }))
  expect(await screen.findByText('Result history')).toBeVisible()
  expect(await screen.findByText('35 net WPM')).toBeVisible()
  expect(screen.queryByRole('alert')).toBeNull()
  expect(query.limit).toHaveBeenCalledTimes(2)
})

it('offers retry after an unexpected history request rejection', async () => {
  query.limit.mockRejectedValueOnce(new Error('Network disconnected'))
  query.limit.mockResolvedValueOnce({ data: [row], error: null })
  renderApp()
  await screen.findByText(account.email)
  showProgress()
  expect(await screen.findByRole('alert')).toHaveTextContent('Check your connection and retry')
  fireEvent.click(screen.getByRole('button', { name: 'Retry loading history' }))
  expect(await screen.findByText('35 net WPM')).toBeVisible()
  expect(query.limit).toHaveBeenCalledTimes(2)
})

it('renders accessible summary and chronological trend from current-user history', async () => {
  const older = { ...row, id: '4fc45504-1668-4a34-bfc7-a87a07091420', created_at: '2026-12-07T17:00:00.000Z', net_wpm: 25, accuracy: 80 }
  const latest = { ...row, id: '5fc45504-1668-4a34-bfc7-a87a07091420', created_at: '2026-12-09T17:00:00.000Z', net_wpm: 45, accuracy: 95 }
  query.limit.mockResolvedValueOnce({ data: [latest, older, row], error: null })
  renderApp()
  await screen.findByText(account.email)
  showProgress()
  expect(screen.getByRole('region', { name: 'Summary' })).toBeVisible()
  expect(screen.getByText('Total tests').parentElement).toHaveTextContent('3')
  expect(screen.getByText('Best net WPM').parentElement).toHaveTextContent('45')
  expect(screen.getByText('Average net WPM').parentElement).toHaveTextContent('35')
  expect(screen.getByText('Latest accuracy').parentElement).toHaveTextContent('95.0%')
  const trend = screen.getByRole('list', { name: 'Chronological net WPM trend' })
  expect(within(trend).getAllByRole('listitem').map(item => item.textContent)).toEqual([
    expect.stringContaining('25'), expect.stringContaining('35'), expect.stringContaining('45'),
  ])
  expect(screen.getByText(/Text equivalent:.*25.*35.*45/)).toBeVisible()
  expect(query.eq).toHaveBeenCalledWith('user_id', account.id)
})

it('keeps a newly saved session when an older history request finishes afterward', async () => {
  let finishHistory!: (response: { data: typeof row[]; error: null }) => void
  query.limit.mockReturnValueOnce(new Promise(resolve => { finishHistory = resolve }))
  query.single.mockImplementationOnce(async () => ({
    data: { ...query.insert.mock.lastCall?.[0], created_at: row.created_at }, error: null,
  }))
  renderApp()
  await screen.findByText(account.email)

  const result = finishTest()
  expect(await result.findByText('Saved to your account.')).toBeVisible()
  const savedWpm = Math.round(query.insert.mock.calls[0][0].net_wpm)
  await act(async () => { finishHistory({ data: [], error: null }) })
  showProgress()

  expect(await screen.findByText(`${savedWpm} net WPM`)).toBeVisible()
  expect(within(screen.getByRole('list', { name: 'Session list' })).getAllByRole('listitem')).toHaveLength(1)
})

it('reloads saved history into the progress view for the signed-in account', async () => {
  query.limit.mockResolvedValue({ data: [row], error: null })
  const firstLoad = renderApp()
  await screen.findByText(account.email)
  firstLoad.unmount()

  renderApp()
  await screen.findByText(account.email)
  showProgress()
  expect(await screen.findByText('35 net WPM')).toBeVisible()
  expect(screen.getByText('Total tests').parentElement).toHaveTextContent('1')
  expect(query.eq).toHaveBeenLastCalledWith('user_id', account.id)
  expect(query.limit).toHaveBeenCalledTimes(2)
})

it('shows account-scoped history and clears it on sign-out', async () => {
  query.limit.mockResolvedValueOnce({ data: [row], error: null })
  const { unmount } = renderApp()
  expect(await screen.findByText(account.email)).toBeVisible()
  showProgress()
  expect(await screen.findByText('35 net WPM')).toBeVisible()
  expect(screen.getByText('87.5% accuracy')).toBeVisible()
  expect(from).toHaveBeenCalledWith('test_results')
  expect(query.eq).toHaveBeenCalledWith('user_id', account.id)
  expect(query.order).toHaveBeenCalledWith('created_at', { ascending: false })
  expect(query.limit).toHaveBeenCalledWith(100)

  await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Sign out' })) })
  expect(auth.signOut).toHaveBeenCalledOnce()
  emitAuth('SIGNED_OUT')
  expect(screen.queryByText('35 net WPM')).toBeNull()
  expect(screen.getByText(/No saved results/)).toBeVisible()
  expect(screen.getByRole('button', { name: 'Sign in with Google' })).toBeVisible()
  unmount()
  expect(unsubscribe).toHaveBeenCalledOnce()
})

it('ignores a history request that finishes after switching accounts', async () => {
  let resolveFirstHistory!: (response: { data: typeof row[]; error: null }) => void
  query.limit.mockReturnValueOnce(new Promise(resolve => { resolveFirstHistory = resolve }))
  query.limit.mockResolvedValueOnce({ data: [{ ...row, user_id: otherAccount.id, net_wpm: 25 }], error: null })
  renderApp()
  await screen.findByText(account.email)
  showProgress()
  expect(screen.getByRole('status')).toHaveTextContent('Loading your saved results')

  emitAuth('SIGNED_IN', otherAccount)
  expect(await screen.findByText('25 net WPM')).toBeVisible()
  expect(screen.getByText('Signed in')).toBeVisible()
  expect(query.eq).toHaveBeenLastCalledWith('user_id', otherAccount.id)
  await act(async () => { resolveFirstHistory({ data: [row], error: null }) })
  expect(screen.queryByText('35 net WPM')).toBeNull()
  expect(screen.getByText('25 net WPM')).toBeVisible()
})

it('shows session and Google sign-in failures while keeping the typing field usable', async () => {
  auth.getUser.mockResolvedValueOnce({ data: null, error: { message: 'Session unavailable' } })
  auth.signInWithOAuth.mockResolvedValueOnce({ error: { message: 'Google sign-in unavailable' } })
  renderApp()
  expect(await screen.findByRole('alert')).toHaveTextContent('Session unavailable')
  fireEvent.click(screen.getByRole('button', { name: 'Sign in with Google' }))
  expect(await screen.findByText('Google sign-in unavailable')).toBeVisible()
  expect(auth.signInWithOAuth).toHaveBeenCalledWith({
    provider: 'google', options: { redirectTo: window.location.origin },
  })
  expect(screen.getByRole('textbox')).toBeEnabled()
  expect(from).not.toHaveBeenCalled()
})

it('reports a failed sign-out and keeps the current account visible', async () => {
  auth.signOut.mockResolvedValueOnce({ error: { message: 'Sign-out unavailable' } })
  renderApp()
  await screen.findByText(account.email)
  fireEvent.click(screen.getByRole('button', { name: 'Sign out' }))
  expect(await screen.findByRole('alert')).toHaveTextContent('Sign-out unavailable')
  expect(screen.getByText(account.email)).toBeVisible()
})

it('keeps the score after a failed save and retries with the same result ID', async () => {
  const now = vi.spyOn(performance, 'now').mockReturnValue(100)
  query.single.mockResolvedValueOnce({ data: null, error: { code: 'offline', message: 'Save unavailable' } })
  query.single.mockImplementationOnce(async () => ({
    data: { ...query.insert.mock.lastCall?.[0], created_at: row.created_at }, error: null,
  }))
  renderApp()
  await screen.findByText(account.email)
  fireEvent.input(screen.getByRole('textbox'), { target: { value: 'A' }, inputType: 'insertText', data: 'A' })
  now.mockReturnValue(30100)
  fireEvent(document, new Event('visibilitychange'))

  const result = within(screen.getByRole('region', { name: 'Test complete' }))
  expect(await result.findByText('Save unavailable')).toBeVisible()
  expect(result.getByText('30.00 s')).toBeVisible()
  expect(query.insert).toHaveBeenCalledOnce()
  expect(query.insert).toHaveBeenCalledWith(expect.objectContaining({
    id: expect.any(String), user_id: account.id, elapsed_ms: 30000,
  }))

  fireEvent.click(result.getByRole('button', { name: 'Save result' }))
  expect(await result.findByText('Saved to your account.')).toBeVisible()
  expect(query.insert).toHaveBeenCalledTimes(2)
  expect(query.insert.mock.calls[1][0]).toEqual(query.insert.mock.calls[0][0])
  showProgress()
  const sessionList = screen.getByRole('list', { name: 'Session list' })
  expect(within(sessionList).getAllByRole('listitem')).toHaveLength(1)
})

it('rejects history containing a row for another account', async () => {
  query.limit.mockResolvedValueOnce({ data: [row, { ...row, user_id: otherAccount.id }], error: null })
  await expect(loadResults(account.id)).resolves.toEqual({
    data: null, error: 'Some saved results were invalid and could not be displayed.',
  })
})

const score = {
  difficulty: 'medium', durationSeconds: 30, elapsedMs: 12000,
  grossWpm: 40, netWpm: 35, accuracy: 87.5, correctChars: 42, incorrectChars: 6, passageId: 'medium-market',
} as const

it('rejects invalid scores before sending an insert', async () => {
  await expect(saveResult(account.id, { ...score, accuracy: 101 }, row.id)).resolves.toEqual({
    data: null, error: 'The result failed validation.',
  })
  expect(from).not.toHaveBeenCalled()
})

it('resolves a duplicate save by looking up the result ID and owner', async () => {
  query.single.mockResolvedValueOnce({ data: null, error: { code: '23505' } })
  query.single.mockResolvedValueOnce({ data: row, error: null })

  await expect(saveResult(account.id, score, row.id)).resolves.toMatchObject({
    data: { id: row.id, netWpm: 35 }, error: null,
  })
  expect(query.insert).toHaveBeenCalledOnce()
  expect(query.eq.mock.calls).toEqual([['id', row.id], ['user_id', account.id]])
})

function finishTest() {
  const now = vi.spyOn(performance, 'now').mockReturnValue(100)
  fireEvent.input(screen.getByRole('textbox'), { target: { value: 'A' }, inputType: 'insertText', data: 'A' })
  now.mockReturnValue(30100)
  fireEvent(document, new Event('visibilitychange'))
  now.mockRestore()
  return within(screen.getByRole('region', { name: 'Test complete' }))
}

it.each(['success', 'failure'])('ignores a pending save %s after switching accounts', async outcome => {
  let finishSave!: (response: { data: unknown; error: { message: string } | null }) => void
  query.single.mockReturnValueOnce(new Promise(resolve => { finishSave = resolve }))
  query.single.mockResolvedValue({ data: null, error: { message: 'Unexpected save' } })
  renderApp()
  await screen.findByText(account.email)
  const result = finishTest()
  expect(result.getByText('Saving…')).toBeVisible()

  emitAuth('SIGNED_IN', otherAccount)
  const submitted = query.insert.mock.calls[0][0]
  await act(async () => {
    finishSave(outcome === 'success'
      ? { data: { ...submitted, created_at: row.created_at }, error: null }
      : { data: null, error: { message: 'Save unavailable' } })
  })
  expect(query.insert).toHaveBeenCalledOnce()
  expect(result.queryByRole('button', { name: 'Save result' })).toBeNull()
  expect(result.queryByText(/Saving…|Saved to your account|Save unavailable/)).toBeNull()
  showProgress()
  expect(await screen.findByText(/No saved results/)).toBeVisible()
})

it('ignores an initial account lookup superseded by an auth event', async () => {
  let finishLookup!: (response: { data: { user: typeof account }; error: null }) => void
  auth.getUser.mockReturnValueOnce(new Promise(resolve => { finishLookup = resolve }))
  renderApp()
  emitAuth('SIGNED_IN', otherAccount)
  await act(async () => { finishLookup({ data: { user: account }, error: null }) })
  expect(screen.getByText('Signed in')).toBeVisible()
  expect(screen.queryByText(account.email)).toBeNull()
  expect(query.eq.mock.calls).toEqual([['user_id', otherAccount.id]])
})

it('restores a locked guest score after an OAuth reload and saves only when asked', async () => {
  auth.getUser.mockResolvedValueOnce({ data: { user: null }, error: null })
  const first = renderApp()
  await act(async () => {})
  const result = finishTest()
  fireEvent.click(result.getByRole('button', { name: 'Sign in with Google to save' }))
  expect(auth.signInWithOAuth).toHaveBeenCalledOnce()
  expect(sessionStorage.length).toBe(1)
  const stored = JSON.parse(sessionStorage.getItem(sessionStorage.key(0)!)!)
  expect(stored).toEqual({ id: expect.any(String), result: {
    passageId: expect.any(String), difficulty: 'medium', durationSeconds: 30, elapsedMs: 30000,
    grossWpm: expect.any(Number), netWpm: expect.any(Number), accuracy: expect.any(Number),
    correctChars: expect.any(Number), incorrectChars: expect.any(Number),
  } })
  first.unmount()

  query.single.mockImplementationOnce(async () => ({
    data: { ...query.insert.mock.lastCall?.[0], created_at: row.created_at }, error: null,
  }))
  const second = renderApp()
  await screen.findByText(account.email)
  const restored = within(screen.getByRole('region', { name: 'Test complete' }))
  expect(restored.getByText('30.00 s')).toBeVisible()
  expect(screen.getByRole('textbox')).toHaveAttribute('readonly')
  expect(screen.getByRole('textbox')).toHaveValue('')
  expect(query.insert).not.toHaveBeenCalled()
  fireEvent.click(restored.getByRole('button', { name: 'Save result' }))
  expect(await restored.findByText('Saved to your account.')).toBeVisible()
  expect(query.insert).toHaveBeenCalledWith(expect.objectContaining({ id: stored.id, user_id: account.id }))
  second.unmount()
  renderApp()
  await screen.findByText(account.email)
  expect(screen.queryByRole('region', { name: 'Test complete' })).toBeNull()
})

it('discards a guest score on Try again before a reload', async () => {
  auth.getUser.mockResolvedValue({ data: { user: null }, error: null })
  const first = renderApp()
  await act(async () => {})
  const result = finishTest()
  expect(sessionStorage.length).toBe(1)
  fireEvent.click(result.getByRole('button', { name: 'Try again' }))
  expect(sessionStorage.length).toBe(0)
  first.unmount()
  renderApp()
  expect(screen.queryByRole('region', { name: 'Test complete' })).toBeNull()
})

it('treats a missing auth session as an ordinary guest visit', async () => {
  auth.getUser.mockResolvedValueOnce({
    data: { user: null }, error: { name: 'AuthSessionMissingError', __isAuthError: true, message: 'Auth session missing!' },
  })
  renderApp()
  await act(async () => {})
  expect(screen.queryByRole('alert')).toBeNull()
  expect(screen.getByRole('textbox')).toBeEnabled()
})

it('keeps a pending save scoped to the same user during token refresh', async () => {
  let finishSave!: (response: { data: unknown; error: null }) => void
  query.single.mockReturnValueOnce(new Promise(resolve => { finishSave = resolve }))
  renderApp()
  await screen.findByText(account.email)
  const result = finishTest()
  emitAuth('TOKEN_REFRESHED', account)
  expect(result.getByText('Saving…')).toBeVisible()
  await act(async () => {
    finishSave({ data: { ...query.insert.mock.calls[0][0], created_at: row.created_at }, error: null })
  })
  expect(await result.findByText('Saved to your account.')).toBeVisible()
  expect(query.insert).toHaveBeenCalledOnce()
  expect(query.limit).toHaveBeenCalledOnce()
})

it.each([
  [JSON.stringify({ id: row.id, result: { ...score, accuracy: 101 } })],
  [JSON.stringify({ id: row.id, result: { ...score, passageId: 'unknown' } })],
  ['{'],
])('ignores invalid completed guest data in session storage', async value => {
  sessionStorage.setItem('typing-race:guest-result:v1', value)
  renderApp()
  await screen.findByText(account.email)
  expect(screen.queryByRole('region', { name: 'Test complete' })).toBeNull()
  expect(screen.getByRole('textbox')).not.toHaveAttribute('readonly')
  expect(query.insert).not.toHaveBeenCalled()
})

it('stores elapsed time in whole milliseconds for early completions', async () => {
  query.single.mockImplementationOnce(async () => ({
    data: { ...query.insert.mock.lastCall?.[0], created_at: row.created_at }, error: null,
  }))
  await expect(saveResult(account.id, { ...score, elapsedMs: 12000.4 }, row.id)).resolves.toMatchObject({
    data: { elapsedMs: 12000 }, error: null,
  })
  expect(query.insert).toHaveBeenCalledWith(expect.objectContaining({ elapsed_ms: 12000 }))
})

it('preserves guest practice on a local HTTP origin without randomUUID', async () => {
  vi.stubGlobal('crypto', { getRandomValues: crypto.getRandomValues.bind(crypto) })
  auth.getUser.mockResolvedValueOnce({ data: { user: null }, error: null })
  renderApp()
  await act(async () => {})
  expect(finishTest().getByText('30.00 s')).toBeVisible()
  expect(sessionStorage.length).toBe(1)
})
