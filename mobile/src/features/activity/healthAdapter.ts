/**
 * Replaceable boundary between SIRILA and the phone's health store
 * (Apple Health on iOS, Health Connect on Android). Platform-enhancement
 * P1, doc 06 §2.
 *
 * Implementations: healthKitAdapter.ts (iOS) and healthConnectAdapter.ts
 * (Android), chosen by createPlatformHealthAdapter(). They need a
 * development build. On the web and in Expo Go the app uses
 * createUnavailableHealthAdapter(), and tests use the fake adapter.
 *
 * SIRILA reads DAILY TOTALS ONLY: steps, distance and active/exercise
 * minutes. Never samples, location, heart rate or cycle data.
 */

export type HealthMetric = 'steps' | 'distance' | 'activeMinutes'
export type HealthSource = 'healthkit' | 'health_connect'

export type HealthAvailability =
  | { kind: 'available'; source: HealthSource }
  /** e.g. web, an old Android phone without Health Connect, or no package installed yet. */
  | { kind: 'unavailable'; reason: 'unsupported_platform' | 'provider_update_required' | 'not_installed' | 'not_built_yet' }

export type MetricPermission = 'granted' | 'denied' | 'not_determined'

export interface DailyHealthTotal {
  /** The phone's local date, 'YYYY-MM-DD'. */
  date: string
  /** Each value is undefined when the platform has no data for it — never filled in as 0. */
  steps?: number
  distanceM?: number
  activeMinutes?: number
}

export interface HealthAdapter {
  getAvailability(): Promise<HealthAvailability>
  getPermissions(metrics: HealthMetric[]): Promise<Record<HealthMetric, MetricPermission>>
  requestPermissions(metrics: HealthMetric[]): Promise<Record<HealthMetric, MetricPermission>>
  /** Platform-deduplicated daily totals for each local date from..to inclusive. */
  readDailyTotals(from: string, to: string, metrics: HealthMetric[]): Promise<DailyHealthTotal[]>
  /** Opens the system screen where the user can change or revoke access. */
  openSystemSettings(): Promise<void>
}

/** For platforms without a health store (web, Expo Go): reads nothing. */
export function createUnavailableHealthAdapter(): HealthAdapter {
  const none = { steps: 'not_determined', distance: 'not_determined', activeMinutes: 'not_determined' } as const
  return {
    getAvailability: async () => ({ kind: 'unavailable', reason: 'not_built_yet' }),
    getPermissions: async () => ({ ...none }),
    requestPermissions: async () => ({ ...none }),
    readDailyTotals: async () => [],
    openSystemSettings: async () => {},
  }
}
