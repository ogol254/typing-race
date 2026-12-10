import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { AppHeader } from './components/AppHeader'
import type { View } from './components/AppHeader'
import { currentAccount, loadResults, signInWithGoogle, signOut, supabase, saveResult } from './data/supabase'
import type { Account } from './data/supabase'
import type { Run, TestResult } from './typing/engine'
import type { SavedResult } from './data/results'
import { ProgressView } from './views/ProgressView'
import { LeaderboardView } from './views/LeaderboardView'
import { TestView } from './views/TestView'
import { recommendPractice } from './data/progress'
import { SharedRaceView } from './views/SharedRaceView'
import { OnlineRaceView } from './views/OnlineRaceView'

const headlines = {
  test: ['Find your flow.', 'Practice typing with a timed test.'],
  progress: ['Every race is a step forward.', 'Review your speed, accuracy, and personal bests.'],
  leaderboard: ['A little friendly competition.', 'Global leaderboard'],
} as const

export function App() {
  const [view, setView] = useState<View>('test')
  const [sharedRace, setSharedRace] = useState(false)
  const [onlineRace, setOnlineRace] = useState(false)
  const [phase, setPhase] = useState<Run['phase']>('ready')
  const [title, subtitle] = onlineRace ? ['Race people anywhere.', 'Every player gets the same passage, pace, and clock.']
    : sharedRace ? ['Pass the device. Keep the race fair.', 'A simple way to race together in the same room.']
    : view !== 'test' || phase === 'ready' ? headlines[view]
      : phase === 'running' ? ['Stay in the rhythm.', 'Follow the passage and use Backspace to correct mistakes.']
        : ['A good run. Now go one better.', '']

  const [{ account, generation }, setSession] = useState<{ account: Account | null; generation: number }>({
    account: null, generation: 0,
  })
  const activeAccountId = useRef<string | null>(null)
  const activeGeneration = useRef(0)
  const accountId = account?.id ?? null
  const [results, setResults] = useState<SavedResult[]>([])
  const [resultsLoading, setResultsLoading] = useState(false)
  const [historyError, setHistoryError] = useState<string | null>(null)
  const [accountError, setAccountError] = useState('')
  const [saveState, setSaveState] = useState<{ id: string; message: string } | null>(null)
  const heading = useRef<HTMLHeadingElement>(null)
  const focusOnNavigate = useRef(false)

  useEffect(() => {
    let active = true
    let receivedAuthEvent = false

    function updateSession(next: Account | null) {
      const nextId = next?.id ?? null
      if (activeAccountId.current !== nextId) {
        activeAccountId.current = nextId
        activeGeneration.current += 1
        setResults([])
        setResultsLoading(nextId !== null)
        setHistoryError(null)
        setSaveState(null)
      }
      setSession({ account: next, generation: activeGeneration.current })
      setAccountError('')
    }

    void currentAccount().then(({ data, error }) => {
      if (!active || receivedAuthEvent) return
      updateSession(data)
      if (error) setAccountError(error)
    })
    const subscription = supabase?.auth.onAuthStateChange((_event, session) => {
      if (!active) return
      receivedAuthEvent = true
      updateSession(session?.user ? { id: session.user.id, email: session.user.email ?? null } : null)
    }).data.subscription
    return () => {
      active = false
      activeAccountId.current = null
      activeGeneration.current += 1
      subscription?.unsubscribe()
    }
  }, [])

  const refreshHistory = useCallback(async () => {
    if (!accountId) return
    const requestGeneration = generation
    setResultsLoading(true)
    setHistoryError(null)
    try {
      const { data, error } = await loadResults(accountId)
      if (activeGeneration.current !== requestGeneration) return
      if (data) {
        setResults(previous => {
          const byId = new Map(previous.map(result => [result.id, result]))
          data.forEach(result => byId.set(result.id, result))
          return [...byId.values()].slice(0, 100)
        })
      }
      if (error) setHistoryError(error)
    } catch {
      if (activeGeneration.current !== requestGeneration) return
      setHistoryError('Could not load your saved results. Check your connection and retry.')
    }
    if (activeGeneration.current === requestGeneration) setResultsLoading(false)
  }, [accountId, generation])

  useEffect(() => {
    if (!accountId) return
    void refreshHistory()
  }, [accountId, refreshHistory])

  useLayoutEffect(() => {
    if (focusOnNavigate.current) {
      heading.current?.focus()
      focusOnNavigate.current = false
    }
  }, [view])

  function navigate(next: View) {
    if (next === view) return
    setSharedRace(false)
    setOnlineRace(false)
    focusOnNavigate.current = true
    setPhase('ready')
    setView(next)
  }

  async function handleSignIn() {
    const { error } = await signInWithGoogle()
    if (error && activeGeneration.current === generation) setAccountError(error)
  }

  async function handleSignOut() {
    const { error } = await signOut()
    if (error && activeGeneration.current === generation) setAccountError(error)
  }

  const persist = useCallback(async (result: TestResult, id: string, ownerId: string) => {
    if (accountId !== ownerId || activeGeneration.current !== generation) return false
    setSaveState({ id, message: 'Saving…' })
    const { data, error } = await saveResult(ownerId, result, id)
    if (activeGeneration.current !== generation) return false
    if (data) {
      setResults(previous => [data, ...previous.filter(item => item.id !== id)].slice(0, 100))
    }
    const message = data ? 'Saved to your account.' : error ?? 'Could not save this result. You can retry.'
    setSaveState(previous => previous?.id === id ? { id, message } : previous)
    return Boolean(data)
  }, [accountId, generation])

  return (
    <>
      <a className="skip-link" href="#main-content">Skip to content</a>
      <AppHeader view={view} onNavigate={navigate} account={account} onSignIn={handleSignIn} onSignOut={handleSignOut} />
      {accountError && <p role="alert" className="account-error">{accountError}</p>}
      <main id="main-content" tabIndex={-1} aria-labelledby="view-title">
        <div className="page-intro">
          <h1 id="view-title" data-view={view} ref={heading} tabIndex={-1}>{title}</h1>
          {subtitle && <p>{subtitle}</p>}
        </div>
        {view === 'test'
          ? onlineRace && account ? <OnlineRaceView account={account} onSave={persist} onExit={() => setOnlineRace(false)} />
            : sharedRace ? <SharedRaceView onExit={() => setSharedRace(false)} />
              : <TestView account={account} practiceRecommendation={recommendPractice(results)} onSave={persist} saveState={saveState} onSignIn={handleSignIn} onProgress={() => navigate('progress')} onPhase={setPhase} onSharedDevice={() => setSharedRace(true)} onOnlineRace={() => setOnlineRace(true)} />
          : view === 'leaderboard' ? <LeaderboardView key={accountId ?? 'guest'} account={account} onSignIn={handleSignIn} />
          : <ProgressView results={results} loading={resultsLoading} error={historyError} onRetry={refreshHistory} onBackToTest={() => navigate('test')} onSignIn={account ? undefined : handleSignIn} />}
      </main>
    </>
  )
}
