export type ThemePreference = 'system' | 'light' | 'dark'

export const THEME_STORAGE_KEY = 'typing-race.theme'
export const DARK_COLOR_SCHEME_QUERY = '(prefers-color-scheme: dark)'

export function readThemePreference(storage: Pick<Storage, 'getItem'>): ThemePreference {
  try {
    const saved = storage.getItem(THEME_STORAGE_KEY)
    return saved === 'light' || saved === 'dark' ? saved : 'system'
  } catch {
    return 'system'
  }
}

export function resolveTheme(preference: ThemePreference, systemPrefersDark: boolean) {
  if (preference !== 'system') return preference
  return systemPrefersDark ? 'dark' : 'light'
}

export function applyTheme(
  root: HTMLElement,
  preference: ThemePreference,
  systemPrefersDark: boolean,
) {
  const theme = resolveTheme(preference, systemPrefersDark)
  root.dataset.theme = theme
  root.style.colorScheme = theme
}
