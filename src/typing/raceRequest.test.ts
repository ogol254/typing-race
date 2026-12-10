import { expect, it } from 'vitest'
import { readRaceRequest } from '../../supabase/functions/races/request'

const request = (body: string) => new Request('https://example.invalid', { method: 'POST', body })

it('accepts monthly analytics only for a calendar month start', async () => {
  await expect(readRaceRequest(request('{"action":"analytics","month":"2027-02-01"}')))
    .resolves.toEqual({ action: 'analytics', month: '2027-02-01' })
  await expect(readRaceRequest(request('{"action":"analytics","month":"2027-02-28"}'))).rejects.toThrow()
  await expect(readRaceRequest(request('{"action":"analytics","month":"2027-02-01","user_id":"other"}'))).rejects.toThrow()
})
