import { useLayoutEffect, useRef, useState } from 'react'
import { AppHeader } from './components/AppHeader'
import type { View } from './components/AppHeader'
import { ProgressView } from './views/ProgressView'
import { TestView } from './views/TestView'

export function App() {
  const [view, setView] = useState<View>('test')
  const heading = useRef<HTMLHeadingElement>(null)
  const focusOnNavigate = useRef(false)

  useLayoutEffect(() => {
    if (focusOnNavigate.current) {
      heading.current?.focus()
      focusOnNavigate.current = false
    }
  }, [view])

  function navigate(next: View) {
    if (next === view) return
    focusOnNavigate.current = true
    setView(next)
  }

  return (
    <>
      <a className="skip-link" href="#main-content">Skip to content</a>
      <AppHeader view={view} onNavigate={navigate} />
      <main id="main-content" tabIndex={-1} aria-labelledby="view-title">
        <h1 id="view-title" ref={heading} tabIndex={-1}>{view === 'test' ? 'Test' : 'Progress'}</h1>
        {view === 'test' ? <TestView /> : <ProgressView onBackToTest={() => navigate('test')} />}
      </main>
    </>
  )
}
