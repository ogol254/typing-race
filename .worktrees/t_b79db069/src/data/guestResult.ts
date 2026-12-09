import type { TestResult } from '../typing/engine'
import { findPassage } from '../typing/passages'
import { isResultId, validateResult } from './results'

const key = 'typing-race:guest-result:v1'

export function clearGuestResult() {
  try {
    window.sessionStorage.removeItem(key)
  } catch {
    // The result remains usable in memory when storage is unavailable.
  }
}

export function readGuestResult() {
  try {
    const stored = window.sessionStorage.getItem(key)
    if (stored === null) return null
    const value: unknown = JSON.parse(stored)
    if (value && typeof value === 'object' && 'id' in value && 'result' in value && isResultId(value.id)) {
      const result = validateResult(value.result)
      const passage = result && findPassage(result.difficulty, result.passageId)
      if (result && passage && result.correctChars + result.incorrectChars <= passage.text.length) {
        return { id: value.id, result, passage }
      }
    }
  } catch {
    // Ignore invalid JSON or unavailable storage.
  }
  return null
}

export function storeGuestResult(id: string, result: TestResult) {
  const validated = validateResult(result)
  if (!isResultId(id) || !validated) return
  try {
    window.sessionStorage.setItem(key, JSON.stringify({ id, result: validated }))
  } catch {
    // The result remains usable in memory when storage is unavailable.
  }
}
