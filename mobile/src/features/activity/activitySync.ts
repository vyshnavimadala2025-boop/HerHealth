import type { DailyHealthTotal, HealthAdapter, HealthMetric, HealthSource } from './healthAdapter'

/** Row shape for the draft activity_daily table (doc 05 §4). null = not provided. */
export interface ActivityUpsertRow {
  activity_date: string
  source: HealthSource
  steps: number | null
  distance_m: number | null
  active_minutes: number | null
  timezone: string | null
  synced_at: string
}

export type SyncResult =
  | { kind: 'synced'; source: HealthSource; days: number }
  | { kind: 'unavailable'; reason: string }
  | { kind: 'no_permission' }
  | { kind: 'error'; message: string }

export const SYNC_METRICS: HealthMetric[] = ['steps', 'distance', 'activeMinutes']
/** Initial read covers 7 days; later syncs re-read today and yesterday (late watch syncs revise totals). */
export const INITIAL_SYNC_DAYS = 7
export const ROUTINE_SYNC_DAYS = 2

function addDays(date: string, days: number): string {
  const [y, m, d] = date.split('-').map(Number)
  const next = new Date(y, m - 1, d + days)
  return `${next.getFullYear()}-${String(next.getMonth() + 1).padStart(2, '0')}-${String(next.getDate()).padStart(2, '0')}`
}

/**
 * Converts platform totals to rows. Values the platform didn't report stay
 * null (never 0), and a day with no values at all produces no row.
 */
export function toUpsertRows(
  totals: DailyHealthTotal[],
  source: HealthSource,
  timezone: string | null,
  syncedAt: string,
): ActivityUpsertRow[] {
  return totals
    .map((total) => ({
      activity_date: total.date,
      source,
      steps: typeof total.steps === 'number' ? Math.round(total.steps) : null,
      distance_m: typeof total.distanceM === 'number' ? Math.round(total.distanceM) : null,
      active_minutes: typeof total.activeMinutes === 'number' ? Math.round(total.activeMinutes) : null,
      timezone,
      synced_at: syncedAt,
    }))
    .filter((row) => row.steps !== null || row.distance_m !== null || row.active_minutes !== null)
}

export interface SyncDependencies {
  adapter: HealthAdapter
  /** Writes rows for the signed-in user (RLS enforces ownership). Must upsert on (user, date, source). */
  upsert: (rows: ActivityUpsertRow[]) => Promise<void>
  today: string
  firstSync: boolean
  timezone?: string | null
  now?: () => Date
}

/**
 * Foreground sync (doc 06 §7): never prompts for permission itself — the
 * consent screen does that first — and never reads metrics the user didn't
 * grant.
 */
export async function syncActivity(deps: SyncDependencies): Promise<SyncResult> {
  const availability = await deps.adapter.getAvailability()
  if (availability.kind === 'unavailable') return { kind: 'unavailable', reason: availability.reason }

  const permissions = await deps.adapter.getPermissions(SYNC_METRICS)
  const granted = SYNC_METRICS.filter((metric) => permissions[metric] === 'granted')
  if (granted.length === 0) return { kind: 'no_permission' }

  const days = deps.firstSync ? INITIAL_SYNC_DAYS : ROUTINE_SYNC_DAYS
  const from = addDays(deps.today, -(days - 1))
  try {
    const totals = await deps.adapter.readDailyTotals(from, deps.today, granted)
    const rows = toUpsertRows(totals, availability.source, deps.timezone ?? null, (deps.now?.() ?? new Date()).toISOString())
    if (rows.length > 0) await deps.upsert(rows)
    return { kind: 'synced', source: availability.source, days: rows.length }
  } catch {
    return { kind: 'error', message: 'Couldn\u2019t sync — try again.' }
  }
}
