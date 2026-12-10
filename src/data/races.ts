import type { RealtimeChannel } from '@supabase/supabase-js'
import { supabase } from './supabase'
import type { Duration } from '../typing/engine'
import type { Difficulty } from '../typing/passages'
import type { Edit } from '../typing/telemetry'
import type { TestResult } from '../typing/engine'

export type LiveRacePlayer = Readonly<{ displayName: string; finished: boolean }>
export type LiveRace = Readonly<{
  id: string
  roomCode: string | null
  mode: 'quick_match' | 'room_code'
  status: 'waiting' | 'running' | 'completed' | 'cancelled' | 'expired'
  difficulty: Difficulty
  durationSeconds: Duration
  passageId: string
  createdAt: string
  startsAt: string | null
  expiresAt: string
  isHost: boolean
  players: LiveRacePlayer[]
}>
export type RaceProgress = Readonly<{ playerKey: string; displayName: string; percent: number; finished: boolean }>

type RaceSettings = { difficulty: Difficulty; duration: Duration; passage: string; displayName: string }

async function request<T>(body: Record<string, unknown>): Promise<T> {
  if (!supabase) throw new Error('Online racing is not configured. Solo practice is still available.')
  const { data, error } = await supabase.functions.invoke('races', { body })
  if (error) {
    const message = data && typeof data.error === 'string' ? data.error : error.message
    throw new Error(message || 'Online racing is temporarily unavailable.')
  }
  if (!data || typeof data !== 'object' || !('race' in data) && !('result' in data) && !('analytics' in data)) {
    throw new Error('The race service returned an invalid response.')
  }
  return ('race' in data ? data.race : 'analytics' in data ? data.analytics : data) as T
}

export const createRoom = (settings: RaceSettings) => request<LiveRace>({ action: 'create', ...settings })
export const quickMatch = (settings: RaceSettings) => request<LiveRace>({ action: 'quickMatch', ...settings })
export const joinRoom = (code: string, displayName: string) => request<LiveRace>({ action: 'join', code, displayName })
export const startRoomRace = (race: string) => request<LiveRace>({ action: 'start', race })
export const getLiveRace = (race: string) => request<LiveRace>({ action: 'snapshot', race })
export async function cancelWaitingRace(race: string) {
  if (!supabase) throw new Error('Online racing is not configured.')
  const { data, error } = await supabase.functions.invoke('races', { body: { action: 'cancel', race } })
  if (error) throw new Error(data?.error ?? error.message)
}
export const completeLiveRace = (race: string, elapsed: number, events: readonly Edit[]) =>
  request<{ result: TestResult }>({ action: 'complete', race, elapsed, events })

export type RaceAnalytics = Readonly<{
  month: string
  uniqueMonthlyPlayers: number
  raceCompletions: number
  returningPlayers: number
  raceCompletionRate: number | null
}>

export const getRaceAnalytics = (month: string) =>
  request<RaceAnalytics>({ action: 'analytics', month })

function isUuid(value: unknown): value is string {
  return typeof value === 'string' && /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(value)
}

function readProgress(value: unknown): RaceProgress | null {
  if (!value || typeof value !== 'object') return null
  const payload = value as Record<string, unknown>
  if (!isUuid(payload.playerKey) || typeof payload.displayName !== 'string' || payload.displayName.length > 24 ||
      typeof payload.percent !== 'number' || !Number.isFinite(payload.percent) || payload.percent < 0 || payload.percent > 100 ||
      typeof payload.finished !== 'boolean') return null
  return payload as RaceProgress
}

export function subscribeToRace(
  raceId: string,
  userId: string,
  displayName: string,
  handlers: {
    onProgress: (progress: RaceProgress) => void
    onPresence: (names: string[]) => void
    onEvent: (event: 'started' | 'player_joined' | 'finished' | 'updated') => void
    onStatus: (status: string) => void
  },
) {
  if (!supabase) throw new Error('Online racing is not configured.')
  const channel = supabase.channel(`typing-race:${raceId}`, {
    config: { private: true, presence: { key: userId }, broadcast: { self: false } },
  })
  channel
    .on('presence', { event: 'sync' }, () => {
      const state = channel.presenceState() as Record<string, Array<{ displayName?: unknown }>>
      handlers.onPresence(Object.values(state).flat().flatMap(player =>
        typeof player.displayName === 'string' ? [player.displayName] : []))
    })
    .on('broadcast', { event: 'progress' }, ({ payload }) => {
      const progress = readProgress(payload)
      if (progress) handlers.onProgress(progress)
    })
    .on('broadcast', { event: 'started' }, () => handlers.onEvent('started'))
    .on('broadcast', { event: 'player_joined' }, () => handlers.onEvent('player_joined'))
    .on('broadcast', { event: 'finished' }, () => handlers.onEvent('finished'))
    .on('broadcast', { event: 'updated' }, () => handlers.onEvent('updated'))
    .subscribe(async status => {
      handlers.onStatus(status)
      if (status === 'SUBSCRIBED') await channel.track({ displayName })
    })
  return channel
}

export async function sendRaceProgress(channel: RealtimeChannel, progress: RaceProgress) {
  await channel.send({ type: 'broadcast', event: 'progress', payload: progress })
}

export async function leaveRaceChannel(channel: RealtimeChannel) {
  await supabase?.removeChannel(channel)
}
