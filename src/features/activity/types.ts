/**
 * Daily activity and hydration (platform-enhancement P1, doc 05).
 *
 * The tables behind these types (activity_daily, movement_goals,
 * hydration_daily) come from supabase/migrations/0027c_activity_and_hydration.sql,
 * which is not yet verified or applied. Until it is
 * approved and applied, the Activity page is a development-only preview.
 */

export const ACTIVITY_SOURCES = ['healthkit', 'health_connect', 'manual'] as const
export type ActivitySource = (typeof ACTIVITY_SOURCES)[number]

export const ACTIVITY_SOURCE_LABELS: Record<ActivitySource, string> = {
  healthkit: 'From Apple Health',
  health_connect: 'From Health Connect',
  manual: 'Entered by you',
}

/** One source's totals for one local date. null = not provided (never shown as 0). */
export interface ActivityDay {
  id: string
  activityDate: string
  source: ActivitySource
  steps: number | null
  distanceM: number | null
  activeMinutes: number | null
  syncedAt: string
}

export interface MovementGoal {
  dailySteps: number | null
  dailyActiveMinutes: number | null
}

export interface HydrationDay {
  entryDate: string
  glasses: number
  dailyGoalGlasses: number | null
}

export const STEP_GOAL_PRESETS = [4000, 6000, 8000, 10000] as const
export const DEFAULT_WATER_GOAL_GLASSES = 8
