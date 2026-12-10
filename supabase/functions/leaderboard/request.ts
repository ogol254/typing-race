import { durations } from '../../../src/typing/engine.ts'
import type { Duration } from '../../../src/typing/engine.ts'
import { difficulties } from '../../../src/typing/passages.ts'
import type { Difficulty } from '../../../src/typing/passages.ts'
import { maxEvents } from '../../../src/typing/telemetry.ts'

const maxBytes = 350_000
const uuid = /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i

export class RequestError extends Error {
  constructor(message: string, public status = 400) { super(message) }
}

type RankedRequest =
  | { action: 'profile' | 'optOut' }
  | { action: 'optIn'; alias: string }
  | { action: 'issue'; difficulty: Difficulty; duration: Duration; passage: string; device: 'desktop' | 'mobile' }
  | { action: 'submit'; token: string; elapsed: number; events: unknown[] }
  | { action: 'report'; entry: string }
  | { action: 'moderate'; entry: string; decision: 'hide' | 'restore' | 'remove'; reason: string }

export async function readRankedRequest(request: Request): Promise<RankedRequest> {
  if (!request.body || Number(request.headers.get('content-length')) > maxBytes) {
    throw new RequestError('Invalid request size.', 413)
  }
  const reader = request.body.getReader()
  const buffer = new Uint8Array(maxBytes)
  let length = 0
  for (;;) {
    const { done, value } = await reader.read()
    if (done) break
    if (length + value.length > maxBytes) {
      void reader.cancel()
      throw new RequestError('Invalid request size.', 413)
    }
    buffer.set(value, length)
    length += value.length
  }

  let body
  try {
    body = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(buffer.subarray(0, length)))
  } catch {
    throw new RequestError('Invalid JSON.')
  }
  if (!body || typeof body !== 'object' || Array.isArray(body)) throw new RequestError('Invalid request.')
  const keys = Object.keys(body).length
  const validId = (value: unknown) => typeof value === 'string' && uuid.test(value)
  switch (body.action) {
    case 'profile':
    case 'optOut':
      if (keys === 1) return body
      break
    case 'optIn':
      if (keys === 2 && typeof body.alias === 'string' && /^[A-Za-z0-9][A-Za-z0-9 _-]{2,23}$/.test(body.alias) &&
          body.alias === body.alias.trim()) return body
      break
    case 'issue':
      if (keys === 5 && Object.hasOwn(difficulties, body.difficulty) && durations.includes(body.duration) &&
          typeof body.passage === 'string' && body.passage.length <= 40 &&
          (body.device === 'desktop' || body.device === 'mobile')) return body
      break
    case 'submit':
      if (keys === 4 && validId(body.token) && Number.isFinite(body.elapsed) && body.elapsed > 0 &&
          body.elapsed <= 60000 && Array.isArray(body.events) && body.events.length <= maxEvents) return body
      break
    case 'report':
      if (keys === 2 && validId(body.entry)) return body
      break
    case 'moderate':
      if (keys === 4 && validId(body.entry) && ['hide', 'restore', 'remove'].includes(body.decision) &&
          typeof body.reason === 'string' && body.reason.trim().length > 0 && body.reason.length <= 240) return body
      break
  }
  throw new RequestError('Invalid leaderboard request. Public names use 3–24 letters, digits, spaces, underscores or hyphens.')
}
