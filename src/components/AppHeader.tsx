import { ThemeSelect } from './ThemeSelect'
import { AppIcon } from './AppIcon'
import type { Account } from '../data/supabase'

const views = { test: 'Test', progress: 'Progress', leaderboard: 'Leaderboard' } as const
const viewIcons = { test: 'zap', progress: 'chart', leaderboard: 'trophy' } as const
export type View = keyof typeof views

type Props = {
  view: View
  onNavigate: (view: View) => void
  account: Account | null
  onSignIn: () => void
  onSignOut: () => void
}

export function AppHeader({ view, onNavigate, account, onSignIn, onSignOut }: Props) {
  return (
    <header className="app-header">
      <div className="header-inner">
        <span className="brand"><span className="visually-hidden">Typing Race</span><AppIcon name="keyboard" size={18} /><span aria-hidden="true">typingrace</span></span>
        <nav aria-label="Practice">
          {(Object.keys(views) as View[]).map((destination) => (
            <button type="button" key={destination} aria-current={view === destination ? 'page' : undefined}
              onClick={() => onNavigate(destination)}><AppIcon name={viewIcons[destination]} />{views[destination]}</button>
          ))}
        </nav>
        <div className="account-actions">
          {account
            ? <><span>{account.email ?? 'Signed in'}</span><button type="button" onClick={onSignOut}>Sign out</button></>
            : <button type="button" onClick={onSignIn}><AppIcon name="logIn" />Sign in with Google</button>}
        </div>
        <ThemeSelect />
      </div>
    </header>
  )
}
