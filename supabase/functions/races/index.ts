import { createClient } from 'npm:@supabase/supabase-js@2.100.0'
import { findPassage } from '../../../src/typing/passages.ts'
import { replayRace } from '../../../src/typing/telemetry.ts'
import { readRaceRequest, RequestError } from './request.ts'

const headers = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, apikey, x-client-info, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}
const json = (body: object, status = 200) => Response.json(body, { status, headers })

Deno.serve(async request => {
  if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers })
  if (request.method !== 'POST') return json({ error: 'Use POST.' }, 405)

  try {
    const bearer = /^Bearer (\S+)$/i.exec(request.headers.get('authorization') ?? '')?.[1]
    if (!bearer) throw new RequestError('Sign in with Google to race across devices.', 401)
    const client = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, {
      auth: { persistSession: false, autoRefreshToken: false },
    })
    const { data: { user }, error } = await client.auth.getUser(bearer)
    if (error || !user || user.app_metadata.provider !== 'google' ||
        !user.identities?.some(identity => identity.provider === 'google')) {
      throw new RequestError('Sign in with Google to race across devices.', 401)
    }
    const body = await readRaceRequest(request)
    const owner = { p_user: user.id }
    async function rpc(name: string, args: Record<string, unknown> = {}) {
      const { data, error } = await client.rpc(name, { ...owner, ...args })
      if (error?.code === '42501') throw new RequestError('This race action is not authorized.', 403)
      if (error?.code === 'P0001') {
        const message = error.message === 'need_opponent' ? 'Invite at least one player before starting.'
          : error.message === 'room_full' ? 'This room has reached its player limit.'
            : error.message === 'rate_limited' ? 'Too many room-code attempts. Wait a few minutes and try again.'
              : 'This room is unavailable. Check the code or create another room.'
        throw new RequestError(message, error.message === 'rate_limited' ? 429 : 409)
      }
      if (error) throw new Error(`Race database action failed (${error.code}).`)
      return data
    }
    async function broadcast(raceId: string, event: 'started' | 'player_joined' | 'finished' | 'updated') {
      const channel = client.channel(`typing-race:${raceId}`, { config: { private: true } })
      try {
        const status = await channel.send({ type: 'broadcast', event, payload: {} })
        if (status !== 'ok') console.warn('Race notification was not delivered.', event)
      } finally {
        await client.removeChannel(channel)
      }
    }

    switch (body.action) {
      case 'create':
      case 'quickMatch': {
        if (!findPassage(body.difficulty, body.passage)) throw new RequestError('Unknown passage.')
        const isTest = Deno.env.get('RACE_ENV') !== 'production'
        const data = await rpc(body.action === 'create' ? 'race_create_room' : 'race_quick_match', {
          p_difficulty: body.difficulty, p_duration: body.duration, p_passage: body.passage,
          p_name: body.displayName, p_is_test: isTest,
        })
        if (body.action === 'quickMatch' && !data.isHost) {
          await broadcast(data.id, 'player_joined')
          await broadcast(data.id, 'started')
        }
        return json({ race: data })
      }
      case 'join': {
        const race = await rpc('race_join_room', { p_code: body.code, p_name: body.displayName })
        await broadcast(race.id, 'player_joined')
        return json({ race })
      }
      case 'start': {
        const race = await rpc('race_start', { p_race: body.race })
        await broadcast(race.id, 'started')
        return json({ race })
      }
      case 'cancel': {
        const cancelled = await rpc('race_cancel_waiting', { p_race: body.race })
        if (!cancelled) throw new RequestError('A race that has started cannot be cancelled.', 409)
        await broadcast(body.race, 'updated')
        return json({})
      }
      case 'snapshot': {
        const race = await rpc('race_snapshot', { p_race: body.race })
        if (!race) throw new RequestError('This room is unavailable.', 404)
        return json({ race })
      }
      case 'analytics': {
        const metrics = await rpc('race_analytics', { p_month: body.month })
        return json({ analytics: metrics })
      }
      case 'complete': {
        const race = await rpc('race_snapshot', { p_race: body.race })
        if (!race || race.status !== 'running' || !race.startsAt || Date.parse(race.startsAt) > Date.now()) {
          throw new RequestError('This race is not active.', 409)
        }
        if (body.elapsed > Date.now() - Date.parse(race.startsAt) + 500) {
          throw new RequestError('Race timing could not be verified.', 409)
        }
        const passage = findPassage(race.difficulty, race.passageId)
        const result = passage && replayRace(passage, race.durationSeconds, body.events, body.elapsed)
        if (!result) throw new RequestError('Race input could not be verified.')
        const saved = await rpc('race_complete', {
          p_race: body.race, p_elapsed: Math.max(1, Math.round(result.elapsedMs)),
          p_net_wpm: result.netWpm, p_accuracy: result.accuracy,
        })
        if (!saved) throw new RequestError('This race result was already recorded.', 409)
        await broadcast(body.race, 'finished')
        return json({ result })
      }
    }
  } catch (error) {
    if (error instanceof RequestError) return json({ error: error.message }, error.status)
    console.error('Race request failed.', error instanceof Error ? error.message : '')
    return json({ error: 'Live racing is temporarily unavailable.' }, 500)
  }
})
