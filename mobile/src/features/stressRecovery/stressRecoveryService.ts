import { supabase } from '../../lib/supabaseClient'
import type { RecoveryAction, RecoveryLevel, StressLevel, StressRecoveryEntry } from './types'

/**
 * UTC "today" — deliberately NOT the shared getLocalDateString() that
 * Daily Check-in and every other feature use. stress_recovery_entries'
 * own migration (0014) enforces `entry_date <= current_date` in Postgres,
 * which evaluates current_date in the database session's timezone (UTC on
 * this project, confirmed). A locally-computed date (getLocalDateString)
 * is numerically ahead of Postgres's UTC current_date for ~5.5 hours daily
 * in any positive-UTC-offset timezone (confirmed: IST, UTC+5:30), which
 * made every save fail with Postgres error 23514 during that window.
 *
 * Per explicit product decision: the database constraint stays exactly as
 * defined, and getLocalDateString's local-day semantics stay unchanged
 * everywhere else (proven identical to the web app's own canonical
 * src/features/periods/dateUtils.ts — this is not a porting bug). This
 * table's entry_date is computed in UTC instead, specifically to match the
 * constraint's own reference frame. Disclosed tradeoff: an entry saved
 * during a local user's midnight-to-~05:30 window (in a positive-UTC-offset
 * timezone) is filed under the UTC calendar day, which can read as
 * "yesterday" by the user's own local clock — deliberate, not an oversight.
 */
function getUtcDateString(date: Date = new Date()): string {
  return date.toISOString().slice(0, 10)
}

interface StressRecoveryEntryRow {
  id: string
  entry_date: string
  stress_level: string | null
  recovery_level: string | null
  recovery_actions: string[]
  reflection: string | null
  created_at: string
  updated_at: string
}

const ENTRY_COLUMNS =
  'id, entry_date, stress_level, recovery_level, recovery_actions, reflection, created_at, updated_at'

function mapRow(row: StressRecoveryEntryRow): StressRecoveryEntry {
  return {
    id: row.id,
    entryDate: row.entry_date,
    stressLevel: row.stress_level as StressLevel | null,
    recoveryLevel: row.recovery_level as RecoveryLevel | null,
    recoveryActions: (row.recovery_actions ?? []) as RecoveryAction[],
    reflection: row.reflection,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  }
}

export async function getTodayStressRecoveryEntry(userId: string): Promise<StressRecoveryEntry | null> {
  const today = getUtcDateString()

  const { data, error } = await supabase
    .from('stress_recovery_entries')
    .select(ENTRY_COLUMNS)
    .eq('user_id', userId)
    .eq('entry_date', today)
    .maybeSingle()

  if (error) throw new Error('Unable to load today’s stress and recovery entry. Please try again.')
  return data ? mapRow(data) : null
}

export interface SaveStressRecoveryInput {
  stressLevel: StressLevel | null
  recoveryLevel: RecoveryLevel | null
  recoveryActions: RecoveryAction[]
  reflection: string | null
}

/** One record per calendar day — upserted by (user_id, entry_date), same pattern as checkinService.saveTodayCheckIn. */
export async function saveTodayStressRecoveryEntry(
  userId: string,
  input: SaveStressRecoveryInput,
): Promise<StressRecoveryEntry> {
  const today = getUtcDateString()

  const { data, error } = await supabase
    .from('stress_recovery_entries')
    .upsert(
      {
        user_id: userId,
        entry_date: today,
        stress_level: input.stressLevel,
        recovery_level: input.recoveryLevel,
        recovery_actions: input.recoveryActions,
        reflection: input.reflection,
      },
      { onConflict: 'user_id,entry_date' },
    )
    .select(ENTRY_COLUMNS)
    .single()

  if (error) throw new Error('We could not save your stress and recovery entry. Please try again.')
  return mapRow(data)
}

export async function getRecentStressRecoveryEntries(userId: string, limit = 7): Promise<StressRecoveryEntry[]> {
  const { data, error } = await supabase
    .from('stress_recovery_entries')
    .select(ENTRY_COLUMNS)
    .eq('user_id', userId)
    .order('entry_date', { ascending: false })
    .limit(limit)

  if (error) throw new Error('Unable to load your recent stress and recovery entries. Please try again.')
  return (data ?? []).map(mapRow)
}
