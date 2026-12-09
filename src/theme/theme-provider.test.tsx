import { act, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, it, vi } from 'vitest'
import { THEME_STORAGE_KEY } from './theme'
import { ThemeProvider, useTheme } from './ThemeProvider'

function mockSystemTheme(matches: boolean) {
  const query = Object.assign(new EventTarget(), { matches })
  vi.stubGlobal('matchMedia', () => query)
  return (dark: boolean) => act(() => {
    query.matches = dark
    query.dispatchEvent(new Event('change'))
  })
}

function ThemeControls() {
  const { preference, resolvedTheme, setPreference } = useTheme()
  return (
    <>
      <p>{preference} / {resolvedTheme}</p>
      <button onClick={() => setPreference('light')}>Light</button>
      <button onClick={() => setPreference('system')}>System</button>
    </>
  )
}

it('loads a stored preference and honors OS changes only in system mode', async () => {
  const changeSystemTheme = mockSystemTheme(true)
  localStorage.setItem(THEME_STORAGE_KEY, 'dark')
  const user = userEvent.setup()
  render(<ThemeProvider><ThemeControls /></ThemeProvider>)
  expect(screen.getByText('dark / dark')).toBeInTheDocument()
  expect(document.documentElement.dataset.theme).toBe('dark')
  changeSystemTheme(false)
  expect(document.documentElement.dataset.theme).toBe('dark')

  await user.click(screen.getByRole('button', { name: 'System' }))
  expect(screen.getByText('system / light')).toBeInTheDocument()
  expect(localStorage.getItem(THEME_STORAGE_KEY)).toBeNull()
  changeSystemTheme(true)
  expect(document.documentElement.dataset.theme).toBe('dark')

  await user.click(screen.getByRole('button', { name: 'Light' }))
  expect(localStorage.getItem(THEME_STORAGE_KEY)).toBe('light')
  expect(document.documentElement.style.colorScheme).toBe('light')
})

it('defaults to the OS theme and still changes appearance with blocked storage', async () => {
  mockSystemTheme(true)
  vi.spyOn(window, 'localStorage', 'get').mockImplementation(() => {
    throw new DOMException('Storage blocked', 'SecurityError')
  })
  const user = userEvent.setup()
  render(<ThemeProvider><ThemeControls /></ThemeProvider>)
  expect(screen.getByText('system / dark')).toBeInTheDocument()
  await user.click(screen.getByRole('button', { name: 'Light' }))
  expect(document.documentElement.dataset.theme).toBe('light')
})
