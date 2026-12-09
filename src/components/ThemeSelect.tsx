import { useRef } from 'react'
import { useTheme } from '../theme/ThemeProvider'

const options = { light: 'Light', dark: 'Dark', system: 'System' } as const

export function ThemeSelect() {
  const { preference, setPreference } = useTheme()
  const details = useRef<HTMLDetailsElement>(null)
  const trigger = useRef<HTMLElement>(null)

  function close() {
    if (details.current) details.current.open = false
    trigger.current?.focus()
  }

  return (
    <details ref={details} className="theme-select"
      onBlur={event => {
        if (!event.currentTarget.contains(event.relatedTarget)) event.currentTarget.open = false
      }}
      onKeyDown={event => {
        if (event.key === 'Escape' && details.current?.open) {
          event.preventDefault()
          close()
        }
      }}>
      <summary ref={trigger} aria-label={`Appearance, ${options[preference]}`}><span className="visually-hidden">Appearance</span>{options[preference]} <span aria-hidden="true">⌄</span></summary>
      <div className="appearance-options" role="group" aria-label="Appearance">
        {(Object.keys(options) as (keyof typeof options)[]).map(value => (
          <button key={value} type="button" aria-pressed={preference === value} onClick={() => {
            setPreference(value)
            close()
          }}>{options[value]}</button>
        ))}
      </div>
    </details>
  )
}
