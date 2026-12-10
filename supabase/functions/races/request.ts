import { durations } from '../../../src/typing/engine.ts'
import type { Duration } from '../../../src/typing/engine.ts'
import { difficulties } from '../../../src/typing/passages.ts'
import type { Difficulty } from '../../../src/typing/passages.ts'
import { maxEvents } from '../../../src/typing/telemetry.ts'

const maxBytes = 350_000
const uuid = /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i
const name = /^[A-Za-z0-9][A-Za-z0-9 _-]{1,23}$/

export class RequestError extends Error {
  constructor(message: string, public status = 400) { super(message) }
}

export type RaceRequest =
  | { action: 'create' | 'quickMatch'; difficulty: Difficulty; duration: Duration; passage: string; displayName: string }
  | { action: 'join'; code: string; displayName: string }
  | { action: 'start' | 'snapshot' | 'cancel'; race: string }
  | { action: 'analytics'; month: string }
  | { action: 'complete'; race: string; elapsed: number; events: unknown[] }

export async function readRaceRequest(request: Request): Promise<RaceRequest> {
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

  let body: Record<string, unknown>
  try {
    body = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(buffer.subarray(0, length)))
  } catch {
    throw new RequestError('Invalid JSON.')
  }
  if (!body || typeof body !== 'object' || Array.isArray(body)) throw new RequestError('Invalid request.')
  const keys = Object.keys(body).length
  const validId = (value: unknown) => typeof value === 'string' && uuid.test(value)
  const validName = (value: unknown) => typeof value === 'string' && name.test(value) && value === value.trim()
  switch (body.action) {
    case 'create':
    case 'quickMatch':
      if (keys === 5 && typeof body.difficulty === 'string' && Object.hasOwn(difficulties, body.difficulty) && durations.includes(body.duration as Duration) &&
          typeof body.passage === 'string' && body.passage.length <= 40 && validName(body.displayName)) return body as RaceRequest
      break
    case 'join':
      if (keys === 3 && typeof body.code === 'string' && /^[A-Fa-f0-9]{8}$/.test(body.code) && validName(body.displayName)) {
        return { action: 'join', code: body.code.toUpperCase(), displayName: body.displayName as string }
      }
      break
    case 'start':
    case 'snapshot':
    case 'cancel':
      if (keys === 2 && validId(body.race)) return body as RaceRequest
      break
    case 'analytics':
      if (keys === 2 && typeof body.month === 'string' && /^\d{4}-\d{2}-01$/.test(body.month)) {
        return body as RaceRequest
      }
      break
    case 'complete':
      if (keys === 4 && validId(body.race) && typeof body.elapsed === 'number' && Number.isFinite(body.elapsed) && body.elapsed > 0 &&
          body.elapsed <= 60000 && Array.isArray(body.events) && body.events.length <= maxEvents) return body as RaceRequest
      break
  }
  throw new RequestError('Invalid live-race request.')
}
