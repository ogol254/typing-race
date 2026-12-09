import { createClient, isAuthSessionMissingError } from '@supabase/supabase-js'
import type { TestResult } from '../typing/engine'
import { isResultId, validateResult, validateStoredResult } from './results'
import type { SavedResult } from './results'

const url = import.meta.env.VITE_SUPABASE_URL
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY
export const supabase = url && key ? createClient(url, key) : null

export type Account = Readonly<{ id: string; email: string | null }>
export type DataResult<T> = Readonly<{ data: T | null; error: string | null }>

export async function currentAccount(): Promise<DataResult<Account>> {
  if (!supabase) return { data: null, error: null }
  const { data, error } = await supabase.auth.getUser()
  if (error) return { data: null, error: isAuthSessionMissingError(error) ? null : error.message }
  return { data: data.user ? { id: data.user.id, email: data.user.email ?? null } : null, error: null }
}

export async function signInWithGoogle(): Promise<DataResult<null>> {
  if (!supabase) return { data: null, error: 'Sign-in is not configured.' }
  const { error } = await supabase.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: window.location.origin } })
  return { data: null, error: error?.message ?? null }
}

export async function signOut(): Promise<DataResult<null>> {
  if (!supabase) return { data: null, error: 'Sign-in is not configured.' }
  const { error } = await supabase.auth.signOut()
  return { data: null, error: error?.message ?? null }
}

export async function loadResults(userId: string): Promise<DataResult<SavedResult[]>> {
  if (!supabase) return { data: null, error: 'Cloud history is not configured.' }
  const { data, error } = await supabase.from('test_results').select('*').eq('user_id', userId).order('created_at', { ascending: false }).limit(100)
  if (error) return { data: null, error: error.message }
  const validated = (data ?? []).map(row => validateStoredResult(row, userId))
  return validated.some(row => row === null)
    ? { data: null, error: 'Some saved results were invalid and could not be displayed.' }
    : { data: validated as SavedResult[], error: null }
}

export async function saveResult(userId: string, result: TestResult, id: string): Promise<DataResult<SavedResult>> {
  if (!supabase) return { data: null, error: 'Cloud history is not configured.' }
  if (!isResultId(userId) || !isResultId(id)) return { data: null, error: 'Invalid account or result identifier.' }
  if (!validateResult(result)) return { data: null, error: 'The result failed validation.' }
  const row = {
    id,
    user_id: userId,
    schema_version: 1,
    difficulty: result.difficulty,
    duration_seconds: result.durationSeconds,
    elapsed_ms: Math.round(result.elapsedMs),
    gross_wpm: result.grossWpm,
    net_wpm: result.netWpm,
    accuracy: result.accuracy,
    correct_chars: result.correctChars,
    incorrect_chars: result.incorrectChars,
    passage_id: result.passageId,
  }
  const inserted = await supabase.from('test_results').insert(row).select('*').single()
  if (!inserted.error) {
    const saved = validateStoredResult(inserted.data, userId)
    return saved ? { data: saved, error: null } : { data: null, error: 'The saved result could not be validated.' }
  }
  if (inserted.error.code !== '23505') return { data: null, error: inserted.error.message }
  const existing = await supabase.from('test_results').select('*').eq('id', id).eq('user_id', userId).single()
  if (existing.error) return { data: null, error: existing.error.message }
  const saved = validateStoredResult(existing.data, userId)
  return saved ? { data: saved, error: null } : { data: null, error: 'The saved result could not be validated.' }
}
