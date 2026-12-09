import type { TestResult } from '../typing/engine'

export type SavedResult = TestResult & Readonly<{ id: string; createdAt: string }>
type StoredResult = Record<string, unknown>

const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i
const isFiniteNumber = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(value)

export function createResultId(): string {
  if (typeof crypto.randomUUID === 'function') return crypto.randomUUID()
  // Local HTTP previews still have getRandomValues, but may lack randomUUID.
  const bytes = crypto.getRandomValues(new Uint8Array(16))
  bytes[6] = (bytes[6] & 0x0f) | 0x40
  bytes[8] = (bytes[8] & 0x3f) | 0x80
  const hex = Array.from(bytes, byte => byte.toString(16).padStart(2, '0')).join('')
  return [hex.slice(0, 8), hex.slice(8, 12), hex.slice(12, 16), hex.slice(16, 20), hex.slice(20)].join('-')
}

export function isResultId(value: unknown): value is string {
  return typeof value === 'string' && uuidPattern.test(value)
}

export function validateResult(value: unknown): TestResult | null {
  if (!value || typeof value !== 'object') return null
  const {
    difficulty, durationSeconds, elapsedMs, grossWpm, netWpm, accuracy,
    correctChars, incorrectChars, passageId,
  } = value as StoredResult
  if (difficulty !== 'easy' && difficulty !== 'medium' && difficulty !== 'hard') return null
  if (durationSeconds !== 15 && durationSeconds !== 30 && durationSeconds !== 60) return null
  if (!isFiniteNumber(elapsedMs) || elapsedMs < 0 || elapsedMs > durationSeconds * 1000) return null
  if (!isFiniteNumber(grossWpm) || !isFiniteNumber(netWpm) || !isFiniteNumber(accuracy)) return null
  if (grossWpm < 0 || netWpm < 0 || accuracy < 0 || accuracy > 100) return null
  if (typeof correctChars !== 'number' || !Number.isSafeInteger(correctChars) || correctChars < 0) return null
  if (typeof incorrectChars !== 'number' || !Number.isSafeInteger(incorrectChars) || incorrectChars < 0) return null
  if (typeof passageId !== 'string' || passageId.length < 1 || passageId.length > 100) return null
  return { difficulty, durationSeconds, elapsedMs, grossWpm, netWpm, accuracy, correctChars, incorrectChars, passageId }
}

export function validateStoredResult(value: unknown, userId: string): SavedResult | null {
  if (!value || typeof value !== 'object' || !isResultId(userId)) return null
  const row = value as StoredResult
  if (row.user_id !== userId || !isResultId(row.id) || row.schema_version !== 1) return null
  if (typeof row.created_at !== 'string' || !Number.isFinite(Date.parse(row.created_at))) return null
  const result = validateResult({
    difficulty: row.difficulty,
    durationSeconds: row.duration_seconds,
    elapsedMs: row.elapsed_ms,
    grossWpm: row.gross_wpm,
    netWpm: row.net_wpm,
    accuracy: row.accuracy,
    correctChars: row.correct_chars,
    incorrectChars: row.incorrect_chars,
    passageId: row.passage_id,
  })
  return result ? { ...result, id: row.id, createdAt: row.created_at } : null
}
