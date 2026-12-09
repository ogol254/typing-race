import { createContext, useContext, useEffect, useLayoutEffect, useState } from 'react'
import type { ReactNode } from 'react'
import {
  applyTheme,
  DARK_COLOR_SCHEME_QUERY,
  readThemePreference,
  resolveTheme,
  THEME_STORAGE_KEY,
} from './theme'
import type { ThemePreference } from './theme'

type ThemeContextValue = {
  preference: ThemePreference
  resolvedTheme: ReturnType<typeof resolveTheme>
  setPreference: (preference: ThemePreference) => void
}

const ThemeContext = createContext<ThemeContextValue | null>(null)

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [preference, setPreferenceState] = useState<ThemePreference>(() => {
    try {
      return readThemePreference(window.localStorage)
    } catch {
      return 'system'
    }
  })
  const [systemTheme] = useState(() => window.matchMedia?.(DARK_COLOR_SCHEME_QUERY))
  const [systemPrefersDark, setSystemPrefersDark] = useState(systemTheme?.matches ?? false)

  useEffect(() => {
    if (preference !== 'system' || !systemTheme) return
    const update = () => setSystemPrefersDark(systemTheme.matches)
    systemTheme.addEventListener('change', update)
    update()
    return () => systemTheme.removeEventListener('change', update)
  }, [preference, systemTheme])

  useLayoutEffect(() => {
    applyTheme(document.documentElement, preference, systemPrefersDark)
  }, [preference, systemPrefersDark])

  function setPreference(next: ThemePreference) {
    if (next === 'system') setSystemPrefersDark(systemTheme?.matches ?? false)
    setPreferenceState(next)
    try {
      if (next === 'system') {
        window.localStorage.removeItem(THEME_STORAGE_KEY)
      } else {
        window.localStorage.setItem(THEME_STORAGE_KEY, next)
      }
    } catch {
      // The current preference still applies in memory.
    }
  }

  return (
    <ThemeContext.Provider value={{
      preference,
      resolvedTheme: resolveTheme(preference, systemPrefersDark),
      setPreference,
    }}>
      {children}
    </ThemeContext.Provider>
  )
}

export function useTheme() {
  const theme = useContext(ThemeContext)
  if (!theme) throw new Error('useTheme requires a ThemeProvider')
  return theme
}
