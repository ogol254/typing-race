import { useTheme } from '../theme/ThemeProvider'
import type { ThemePreference } from '../theme/theme'

const options = {
  system: 'System',
  light: 'Light',
  dark: 'Dark',
} satisfies Record<ThemePreference, string>

export function ThemeSelect() {
  const { preference, setPreference } = useTheme()
  return (
    <label className="theme-select">
      Theme
      <select
        value={preference}
        onChange={(event) => setPreference(event.currentTarget.value as ThemePreference)}
      >
        {Object.entries(options).map(([value, label]) => (
          <option key={value} value={value}>{label}</option>
        ))}
      </select>
    </label>
  )
}
