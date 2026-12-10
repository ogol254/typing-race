import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, it, vi } from 'vitest'
import { App } from './App'
import { ThemeProvider } from './theme/ThemeProvider'

vi.hoisted(() => {
  vi.stubEnv('VITE_SUPABASE_URL', '')
  vi.stubEnv('VITE_SUPABASE_PUBLISHABLE_KEY', '')
})

function renderShell() {
  render(<ThemeProvider><App /></ThemeProvider>)
  return userEvent.setup()
}

it('opens Test and lets keyboard users visit the empty Progress view and return', async () => {
  const user = renderShell()
  const nav = screen.getByRole('navigation', { name: 'Practice' })
  const test = within(nav).getByRole('button', { name: 'Test' })
  const progress = within(nav).getByRole('button', { name: 'Progress' })
  expect(screen.getByRole('banner')).toBeInTheDocument()
  expect(within(screen.getByRole('main')).getByRole('heading', { level: 1, name: 'Find your flow.' })).toBeVisible()
  expect(screen.getByRole('heading', { name: 'Typing practice' })).toBeVisible()
  expect(test).toHaveAttribute('aria-current', 'page')

  await user.tab()
  expect(screen.getByRole('link', { name: 'Skip to content' })).toHaveFocus()
  await user.tab()
  await user.tab()
  expect(progress).toHaveFocus()
  await user.keyboard('{Enter}')
  expect(progress).toHaveAttribute('aria-current', 'page')
  expect(test).not.toHaveAttribute('aria-current')
  expect(screen.getByRole('heading', { level: 1, name: 'Every race is a step forward.' })).toHaveFocus()
  expect(screen.getByText(/No saved results are available yet/)).toBeVisible()
  await user.tab()
  expect(screen.getByRole('button', { name: 'Back to Test' })).toHaveFocus()
  await user.keyboard('{Enter}')
  expect(screen.getByRole('heading', { level: 1, name: 'Find your flow.' })).toHaveFocus()
})

it('opens the appearance menu and applies a keyboard-selected theme', async () => {
  const user = renderShell()
  const appearance = screen.getByLabelText('Appearance, System')
  await user.click(appearance)
  expect(screen.getByRole('button', { name: 'System' })).toHaveAttribute('aria-pressed', 'true')
  await user.click(screen.getByRole('button', { name: 'Dark' }))
  expect(document.documentElement.dataset.theme).toBe('dark')
  expect(screen.getByLabelText('Appearance, Dark')).toHaveFocus()
})

it('uses decorative Lucide icons while preserving accessible control names', () => {
  renderShell()
  const nav = screen.getByRole('navigation', { name: 'Practice' })
  for (const name of ['Test', 'Progress', 'Leaderboard']) {
    expect(within(nav).getByRole('button', { name }).querySelector('svg[aria-hidden="true"]')).not.toBeNull()
  }
  expect(screen.getByRole('button', { name: 'Sign in with Google' }).querySelector('svg[aria-hidden="true"]')).not.toBeNull()
  expect(screen.getByLabelText('Appearance, System').querySelector('svg[aria-hidden="true"]')).not.toBeNull()
})

it('keeps typing available when Google sign-in is unconfigured', async () => {
  const user = renderShell()
  await user.click(screen.getByRole('button', { name: 'Sign in with Google' }))
  expect(await screen.findByRole('alert')).toHaveTextContent('Sign-in is not configured.')

  const input = screen.getByRole('textbox')
  await user.type(input, 'A')
  expect(input).toHaveValue('A')
  expect(screen.getByRole('combobox', { name: 'Duration' })).toBeDisabled()
})
