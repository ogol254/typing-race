import { supabase } from './supabase'
import { isResultId } from './results'
import { difficulties } from '../typing/passages'
import type { Edit } from '../typing/telemetry'
import type { Difficulty } from '../typing/passages'
import type { Duration } from '../typing/engine'

export type Device = 'desktop' | 'mobile'
export const pageSize = 10

type Action =
  | { action: 'profile' | 'optOut' }
  | { action: 'optIn'; alias: string }
  | { action: 'report'; entry: string }
  | { action: 'issue'; difficulty: Difficulty; duration: Duration; passage: string; device: Device }
  | { action: 'submit'; token: string; elapsed: number; events: Edit[] }

export type LeaderboardRow = {
  id: string; alias: string; difficulty: string; device: string
  net_wpm: number; accuracy: number; elapsed_ms: number; created_at: string
}

function isLeaderboardRow(row: LeaderboardRow): boolean {
  return Boolean(row && isResultId(row.id) && typeof row.alias === 'string' &&
    row.alias.length >= 3 && row.alias.length <= 24 && Object.hasOwn(difficulties, row.difficulty) &&
    (row.device === 'desktop' || row.device === 'mobile') &&
    Number.isFinite(row.net_wpm) && row.net_wpm >= 0 &&
    Number.isFinite(row.accuracy) && row.accuracy >= 0 && row.accuracy <= 100 &&
    Number.isInteger(row.elapsed_ms) && row.elapsed_ms > 0 && row.elapsed_ms <= 60000 &&
    typeof row.created_at === 'string' && Number.isFinite(Date.parse(row.created_at)))
}

export async function loadLeaderboard(difficulty: string, device: string, page: number): Promise<LeaderboardRow[]> {
  if (!supabase) throw new Error('Leaderboard is not configured.')
  let query = supabase.from('leaderboard_scores')
    .select('id,alias,difficulty,device,net_wpm,accuracy,elapsed_ms,created_at')
  if (difficulty) query = query.eq('difficulty', difficulty)
  if (device) query = query.eq('device', device)
  const { data, error } = await query.order('net_wpm', { ascending: false })
    .order('accuracy', { ascending: false }).order('created_at').order('id')
    .range(page * pageSize, (page + 1) * pageSize)
  if (error) throw error
  if (!Array.isArray(data) || !data.every(isLeaderboardRow)) throw new Error('Invalid leaderboard data.')
  return data
}

export async function leaderboardAction(body: Action): Promise<{ alias?: string | null; token?: string }> {
  if (!supabase) throw new Error('Leaderboard is not configured.')
  const { data, error } = await supabase.functions.invoke('leaderboard', { body, timeout: 10000 })
  if (error) {
    const response = error.context
    if (response instanceof Response) {
      const payload = await response.json().catch(() => null)
      if (typeof payload?.error === 'string') throw new Error(payload.error)
    }
    throw new Error('Leaderboard request failed. Check your connection and try again.')
  }
  if (!data || typeof data !== 'object' || Array.isArray(data) || (body.action === 'issue' && !isResultId(data.token)) ||
      (data.alias != null && typeof data.alias !== 'string')) throw new Error('Invalid leaderboard response.')
  return data
}
