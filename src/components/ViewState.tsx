import type { ReactNode } from 'react'

type ViewStateProps = {
  kind: 'placeholder' | 'empty' | 'loading' | 'error'
  title: string
  message: string
  action?: ReactNode
}

export function ViewState({ kind, title, message, action }: ViewStateProps) {
  const role = kind === 'loading' ? 'status' : kind === 'error' ? 'alert' : undefined

  return (
    <div className="view-state" data-state={kind}>
      <div role={role}>
        <h2>{title}</h2>
        <p>{message}</p>
      </div>
      {action}
    </div>
  )
}
