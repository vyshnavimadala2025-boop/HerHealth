import { supabase } from '@/lib/supabaseClient'
import type { ActivityDay, ActivitySource, HydrationDay, MovementGoal } from '@/features/activity/types'

/**
 * Reads and writes the P1 activity tables. These tables exist only as a
 * migration 0027c, which is not yet verified or applied anywhere; until then
 * every call here fails and the (development-only) Activity page shows an
 * honest "not set up yet" error rather than invented values.
 */

interface ActivityRow {
  id: string
  activity_date: string
  source: string
  steps: number | null
  distance_m: number | null
  active_minutes: number | null
  synced_at: string
}

const ACTIVITY_COLUMNS = 'id, activity_date, source, steps, distance_m, active_minutes, synced_at'

function mapActivity(row: ActivityRow): ActivityDay {
  return {
    id: row.id,
    activityDate: row.activity_date,
    source: row.source as ActivitySource,
    steps: row.steps,
    distanceM: row.distance_m,
    activeMinutes: row.active_minutes,
    syncedAt: row.synced_at,
  }
}

export async function getActivityDays(userId: string, startDate?: string): Promise<ActivityDay[]> {
  let query = supabase
    .from('activity_daily')
    .select(ACTIVITY_COLUMNS)
    .eq('user_id', userId)
    .order('activity_date', { ascending: false })
  if (startDate) query = query.gte('activity_date', startDate)
  const { data, error } = await query
  if (error) throw new Error('Unable to load your activity. Please try again.')
  return (data ?? []).map(mapActivity)
}

export interface ManualActivityInput {
  activityDate: string
  steps: number | null
  distanceM: number | null
  activeMinutes: number | null
}

/** One manual row per date, upserted on (user_id, activity_date, source). */
export async function saveManualActivity(userId: string, input: ManualActivityInput): Promise<ActivityDay> {
  const { data, error } = await supabase
    .from('activity_daily')
    .upsert(
      {
        user_id: userId,
        activity_date: input.activityDate,
        source: 'manual',
        steps: input.steps,
        distance_m: input.distanceM,
        active_minutes: input.activeMinutes,
        timezone: Intl.DateTimeFormat().resolvedOptions().timeZone ?? null,
        synced_at: new Date().toISOString(),
      },
      { onConflict: 'user_id,activity_date,source' },
    )
    .select(ACTIVITY_COLUMNS)
    .single()
  if (error) throw new Error('We could not save your activity. Please try again.')
  return mapActivity(data)
}

export async function deleteActivityDay(id: string): Promise<void> {
  const { error } = await supabase.from('activity_daily').delete().eq('id', id)
  if (error) throw new Error('We could not delete that entry. Please try again.')
}

export async function getMovementGoal(userId: string): Promise<MovementGoal | null> {
  const { data, error } = await supabase
    .from('movement_goals')
    .select('daily_steps, daily_active_minutes')
    .eq('user_id', userId)
    .maybeSingle()
  if (error) throw new Error('Unable to load your movement goal. Please try again.')
  return data ? { dailySteps: data.daily_steps, dailyActiveMinutes: data.daily_active_minutes } : null
}

export async function saveMovementGoal(userId: string, goal: MovementGoal): Promise<void> {
  const { error } = await supabase
    .from('movement_goals')
    .upsert({ user_id: userId, daily_steps: goal.dailySteps, daily_active_minutes: goal.dailyActiveMinutes }, { onConflict: 'user_id' })
  if (error) throw new Error('We could not save your goal. Please try again.')
}

export async function getHydrationDays(userId: string, startDate?: string): Promise<HydrationDay[]> {
  let query = supabase
    .from('hydration_daily')
    .select('entry_date, glasses, daily_goal_glasses')
    .eq('user_id', userId)
    .order('entry_date', { ascending: false })
  if (startDate) query = query.gte('entry_date', startDate)
  const { data, error } = await query
  if (error) throw new Error('Unable to load your water log. Please try again.')
  return (data ?? []).map((row) => ({ entryDate: row.entry_date, glasses: row.glasses, dailyGoalGlasses: row.daily_goal_glasses }))
}

export async function saveHydration(userId: string, day: HydrationDay): Promise<void> {
  const { error } = await supabase
    .from('hydration_daily')
    .upsert(
      { user_id: userId, entry_date: day.entryDate, glasses: day.glasses, daily_goal_glasses: day.dailyGoalGlasses },
      { onConflict: 'user_id,entry_date' },
    )
  if (error) throw new Error('We could not save your water log. Please try again.')
}
