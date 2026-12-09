import { ThemeSelect } from './ThemeSelect'

const views = { test: 'Test', progress: 'Progress' } as const
export type View = keyof typeof views

export function AppHeader({ view, onNavigate }: { view: View; onNavigate: (view: View) => void }) {
  return (
    <header className="app-header">
      <div className="header-inner">
        <span className="brand">Typing Race</span>
        <nav aria-label="Practice">
          {(Object.keys(views) as View[]).map((destination) => (
            <button
              type="button"
              key={destination}
              aria-current={view === destination ? 'page' : undefined}
              onClick={() => onNavigate(destination)}
            >
              {views[destination]}
            </button>
          ))}
        </nav>
        <ThemeSelect />
      </div>
    </header>
  )
}
