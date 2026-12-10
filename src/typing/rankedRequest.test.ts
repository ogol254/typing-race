import { expect, it } from 'vitest'
import { readRankedRequest } from '../../supabase/functions/leaderboard/request'

const request = (body: string) => new Request('https://example.invalid', { method: 'POST', body })

it('accepts a bounded known action and rejects extra fields', async () => {
  await expect(readRankedRequest(request('{"action":"profile"}'))).resolves.toEqual({ action: 'profile' })
  await expect(readRankedRequest(request('{"action":"profile","user_id":"someone"}'))).rejects.toThrow()
})

it('rejects aliases containing contact information and oversized bodies', async () => {
  await expect(readRankedRequest(request('{"action":"optIn","alias":"user@example.org"}'))).rejects.toThrow()
  await expect(readRankedRequest(request(' '.repeat(400000)))).rejects.toThrow()
})
