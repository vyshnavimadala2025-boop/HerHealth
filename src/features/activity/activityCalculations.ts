import { addDays } from '@/features/periods/dateUtils'
import type { ActivityDay, ActivitySource, HydrationDay } from '@/features/activity/types'

/** Device sources outrank manual entry. Sources are never added together. */
const SOURCE_PRIORITY: Record<ActivitySource, number> = { healthkit: 0, health_connect: 0, manual: 1 }

/**
 * Picks the single row to display for one date: a device source if any
 * exists (most recently synced first), otherwise the manual entry.
 */
export function pickDisplayRow(rowsForDate: ActivityDay[]): ActivityDay | null {
  if (rowsForDate.length === 0) return null
  return [...rowsForDate].sort(
    (a, b) => SOURCE_PRIORITY[a.source] - SOURCE_PRIORITY[b.source] || b.syncedAt.localeCompare(a.syncedAt),
  )[0]
}

export interface DisplayDay {
  date: string
  row: ActivityDay | null
}

/** The last `count` local dates ending at `today`, oldest first, each with its display row (or null). */
export function buildRecentDays(rows: ActivityDay[], today: string, count = 7): DisplayDay[] {
  const byDate = new Map<string, ActivityDay[]>()
  for (const row of rows) {
    const list = byDate.get(row.activityDate) ?? []
    list.push(row)
    byDate.set(row.activityDate, list)
  }
  const days: DisplayDay[] = []
  for (let offset = count - 1; offset >= 0; offset -= 1) {
    const date = addDays(today, -offset)
    days.push({ date, row: pickDisplayRow(byDate.get(date) ?? []) })
  }
  return days
}

export interface WeeklyStepSummary {
  totalSteps: number | null
  daysWithData: number
  /** Average over days with step data only; null when there are none. */
  averageSteps: number | null
}

export function summarizeSteps(days: DisplayDay[]): WeeklyStepSummary {
  const values = days.map((day) => day.row?.steps).filter((value): value is number => typeof value === 'number')
  if (values.length === 0) return { totalSteps: null, daysWithData: 0, averageSteps: null }
  const total = values.reduce((sum, value) => sum + value, 0)
  return { totalSteps: total, daysWithData: values.length, averageSteps: Math.round(total / values.length) }
}

/**
 * Consecutive days the step goal was met, counting back from today. If
 * today's goal isn't met yet, counting starts from yesterday so an
 * unfinished day doesn't end the streak. A day without step data, or below
 * the goal, ends it.
 */
export function calculateStepStreak(days: DisplayDay[], dailyStepGoal: number | null): number {
  if (!dailyStepGoal || days.length === 0) return 0
  const met = (day: DisplayDay) => typeof day.row?.steps === 'number' && day.row.steps >= dailyStepGoal
  let index = days.length - 1
  if (!met(days[index])) index -= 1
  let streak = 0
  while (index >= 0 && met(days[index])) {
    streak += 1
    index -= 1
  }
  return streak
}

/** 0–100 progress toward a goal, or null when there is no value or no goal. */
export function goalProgressPercent(value: number | null | undefined, goal: number | null): number | null {
  if (typeof value !== 'number' || !goal) return null
  return Math.min(100, Math.round((value / goal) * 100))
}

export type TodayActivityState =
  | { kind: 'value'; row: ActivityDay }
  | { kind: 'no-data' }

export function describeToday(days: DisplayDay[]): TodayActivityState {
  const today = days[days.length - 1]
  return today?.row ? { kind: 'value', row: today.row } : { kind: 'no-data' }
}

/** Formats metres as km with one decimal (e.g. 3200 → "3.2 km"), or "—" when not provided. */
export function formatDistance(distanceM: number | null | undefined): string {
  if (typeof distanceM !== 'number') return '—'
  return `${(distanceM / 1000).toFixed(1)} km`
}

export function formatCount(value: number | null | undefined): string {
  return typeof value === 'number' ? value.toLocaleString('en-US') : '—'
}

export function hydrationForDate(days: HydrationDay[], date: string): HydrationDay | null {
  return days.find((day) => day.entryDate === date) ?? null
}
