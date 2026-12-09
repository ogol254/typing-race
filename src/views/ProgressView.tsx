import { ViewState } from '../components/ViewState'

export function ProgressView({ onBackToTest }: { onBackToTest: () => void }) {
  return (
    <ViewState
      kind="empty"
      title="Result history"
      message="No saved results are available yet."
      action={<button type="button" className="action" onClick={onBackToTest}>Back to Test</button>}
    />
  )
}
