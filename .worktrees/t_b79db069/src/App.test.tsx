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
  expect(within(screen.getByRole('main')).getByRole('heading', { level: 1, name: 'Test' })).toBeVisible()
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
  expect(screen.getByRole('heading', { level: 1, name: 'Progress' })).toHaveFocus()
  expect(screen.getByText(/No saved results are available yet/)).toBeVisible()
  await user.tab()
  expect(screen.getByRole('button', { name: 'Back to Test' })).toHaveFocus()
  await user.keyboard('{Enter}')
  expect(screen.getByRole('heading', { level: 1, name: 'Test' })).toHaveFocus()
})

it('offers a labeled native theme selector', async () => {
  const user = renderShell()
  const select = screen.getByRole('combobox', { name: 'Theme' })
  expect(within(select).getAllByRole('option').map((option) => option.textContent)).toEqual([
    'System', 'Light', 'Dark',
  ])
  expect(select).toHaveValue('system')
  await user.tab()
  await user.tab()
  await user.tab()
  await user.tab()
  await user.tab()
  expect(select).toHaveFocus()
  await user.selectOptions(select, 'dark')
  expect(document.documentElement.dataset.theme).toBe('dark')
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
