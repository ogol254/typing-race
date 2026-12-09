import { createClient } from 'npm:@supabase/supabase-js@2.100.0'
import { findPassage } from '../../../src/typing/passages.ts'
import { replay } from '../../../src/typing/telemetry.ts'
import { readRankedRequest, RequestError } from './request.ts'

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
    if (!bearer) throw new RequestError('Sign in with Google to continue.', 401)
    const client = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, {
      auth: { persistSession: false, autoRefreshToken: false },
    })
    const { data: { user }, error } = await client.auth.getUser(bearer)
    if (error || !user || user.app_metadata.provider !== 'google' ||
        !user.identities?.some(identity => identity.provider === 'google')) {
      throw new RequestError('Sign in with Google to continue.', 401)
    }
    const body = await readRankedRequest(request)
    const owner = { p_user: user.id }
    async function rpc(name: string, args: Record<string, unknown> = {}) {
      const { data, error } = await client.rpc(name, { ...owner, ...args })
      if (error?.code === '42501') throw new RequestError('This leaderboard action is not authorized.', 403)
      if (error) throw new Error(`Database action failed (${error.code}).`)
      return data
    }

    switch (body.action) {
      case 'profile':
        return json({ alias: await rpc('ranked_profile') })
      case 'optIn':
        return json({ alias: await rpc('ranked_set_profile', { p_alias: body.alias }) })
      case 'optOut':
        await rpc('ranked_set_profile', { p_alias: null })
        return json({})
      case 'issue': {
        if (!findPassage(body.difficulty, body.passage)) throw new RequestError('Unknown passage.')
        const token = await rpc('ranked_issue', {
          p_difficulty: body.difficulty, p_duration: body.duration, p_passage: body.passage, p_device: body.device,
        })
        if (!token) throw new RequestError('Choose a public name on the leaderboard before starting a ranked run.', 409)
        return json({ token })
      }
      case 'submit': {
        const { data: token, error: lookup } = await client.from('ranked_tokens').select('*')
          .eq('id', body.token).eq('user_id', user.id).maybeSingle()
        if (lookup) throw new Error('Token lookup failed.')
        if (!token || Date.parse(token.expires_at) <= Date.now() ||
            body.elapsed > Date.now() - Date.parse(token.issued_at) + 250) {
          throw new RequestError('Ranked token expired or already used.', 409)
        }
        const passage = findPassage(token.difficulty, token.passage_id)
        const score = passage && replay(passage, token.duration_seconds, body.events, body.elapsed)
        if (!score) throw new RequestError('Ranked input could not be verified.')
        const published = await rpc('ranked_publish', {
          p_token: body.token, p_elapsed: Math.max(1, Math.round(body.elapsed)),
          p_wpm: score.netWpm, p_accuracy: score.accuracy,
        })
        if (!published) throw new RequestError('Ranked token expired or already used.', 409)
        return json({})
      }
      case 'report':
        if (!await rpc('ranked_report', { p_entry: body.entry })) throw new RequestError('This score cannot be reported.', 409)
        return json({})
      case 'moderate':
        if (!await rpc('ranked_moderate', { p_entry: body.entry, p_decision: body.decision, p_reason: body.reason.trim() })) {
          throw new RequestError('This score cannot be moderated.', 409)
        }
        return json({})
    }
  } catch (error) {
    if (error instanceof RequestError) return json({ error: error.message }, error.status)
    console.error('Leaderboard request failed.', error instanceof Error ? error.message : '')
    return json({ error: 'Leaderboard service is temporarily unavailable.' }, 500)
  }
})
