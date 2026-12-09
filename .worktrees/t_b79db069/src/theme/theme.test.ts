import { describe, expect, it } from 'vitest'
import { applyTheme, readThemePreference, resolveTheme, THEME_STORAGE_KEY } from './theme'

describe('theme preference', () => {
  it.each([null, 'system', 'invalid', 'light', 'dark'])('reads %s from storage', (value) => {
    expect(readThemePreference({
      getItem: (key) => key === THEME_STORAGE_KEY ? value : null,
    })).toBe(value === 'light' || value === 'dark' ? value : 'system')
  })

  it('defaults to system when storage is blocked', () => {
    expect(readThemePreference({
      getItem: () => { throw new Error('Storage blocked') },
    })).toBe('system')
  })

  it('resolves system and explicit preferences', () => {
    expect(resolveTheme('system', true)).toBe('dark')
    expect(resolveTheme('system', false)).toBe('light')
    expect(resolveTheme('light', true)).toBe('light')
    expect(resolveTheme('dark', false)).toBe('dark')
  })

  it('applies the palette and the native control color scheme', () => {
    const root = document.createElement('div')
    applyTheme(root, 'system', true)
    expect(root.dataset.theme).toBe('dark')
    expect(root.style.colorScheme).toBe('dark')
  })
})
