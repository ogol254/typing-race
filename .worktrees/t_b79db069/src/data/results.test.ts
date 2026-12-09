import { describe, expect, it } from 'vitest'
import { validateStoredResult } from './results'

const validRow = {
  id: '2fc45504-1668-4a34-bfc7-a87a07091420',
  user_id: '996f0d6d-0773-4c4b-9a7d-d10d0236c314',
  created_at: '2026-12-09T17:00:00.000Z',
  schema_version: 1,
  difficulty: 'medium',
  duration_seconds: 30,
  elapsed_ms: 12000,
  gross_wpm: 40,
  net_wpm: 35,
  accuracy: 87.5,
  correct_chars: 42,
  incorrect_chars: 6,
  passage_id: 'medium-market',
}

describe('validateStoredResult', () => {
  it('accepts a valid row owned by the requested user and returns a domain result', () => {
    expect(validateStoredResult(validRow, validRow.user_id)).toMatchObject({
      id: validRow.id, netWpm: 35, accuracy: 87.5, passageId: 'medium-market',
    })
  })

  it('rejects malformed data and data owned by another identity', () => {
    expect(validateStoredResult({ ...validRow, accuracy: 101 }, validRow.user_id)).toBeNull()
    expect(validateStoredResult(validRow, 'a6a45504-1668-4a34-bfc7-a87a07091420')).toBeNull()
  })
})
