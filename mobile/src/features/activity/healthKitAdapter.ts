import type { DailyHealthTotal, HealthAdapter, HealthMetric, MetricPermission } from './healthAdapter'
import { eachLocalDate, localDayRange } from './healthDates'

/**
 * iOS Apple Health adapter (@kingstinct/react-native-healthkit 16.2.0).
 * Read-only: no write access is requested and the app.json plugin turns off
 * background delivery, so sync runs only while the app is open.
 *
 * Apple never tells an app whether READ access was refused, only whether it
 * still needs to ask. So 'granted' here means "the user has answered the
 * request". If they said no, Apple Health returns no data, and the days read
 * as "not provided" (null), never as 0 steps.
 */

export type HealthKitIdentifier =
  | 'HKQuantityTypeIdentifierStepCount'
  | 'HKQuantityTypeIdentifierDistanceWalkingRunning'
  | 'HKQuantityTypeIdentifierAppleExerciseTime'

export type HealthKitUnit = 'count' | 'm' | 'min'

/** Mirrors AuthorizationRequestStatus: 0 unknown, 1 shouldRequest, 2 unnecessary. */
export const REQUEST_STATUS_SHOULD_REQUEST = 1
export const REQUEST_STATUS_UNNECESSARY = 2

export interface HealthKitClient {
  isHealthDataAvailableAsync(): Promise<boolean>
  getRequestStatusForAuthorization(toCheck: { toRead: HealthKitIdentifier[] }): Promise<number>
  requestAuthorization(toRequest: { toRead: HealthKitIdentifier[] }): Promise<boolean>
  /** cumulativeSum over the range; Apple Health removes phone/watch overlap itself. */
  queryStatisticsForQuantity(
    identifier: HealthKitIdentifier,
    statistics: readonly ['cumulativeSum'],
    options: { filter: { date: { startDate: Date; endDate: Date } }; unit: HealthKitUnit },
  ): Promise<{ sumQuantity?: { quantity: number } }>
  openHealthSettings(): Promise<void>
}

const IDENTIFIER: Record<HealthMetric, HealthKitIdentifier> = {
  steps: 'HKQuantityTypeIdentifierStepCount',
  distance: 'HKQuantityTypeIdentifierDistanceWalkingRunning',
  activeMinutes: 'HKQuantityTypeIdentifierAppleExerciseTime',
}

const UNIT: Record<HealthMetric, HealthKitUnit> = { steps: 'count', distance: 'm', activeMinutes: 'min' }

export function createHealthKitAdapter(client: HealthKitClient): HealthAdapter {
  async function permissions(metrics: HealthMetric[]): Promise<Record<HealthMetric, MetricPermission>> {
    const result: Record<HealthMetric, MetricPermission> = {
      steps: 'not_determined',
      distance: 'not_determined',
      activeMinutes: 'not_determined',
    }
    for (const metric of metrics) {
      const status = await client.getRequestStatusForAuthorization({ toRead: [IDENTIFIER[metric]] })
      result[metric] = status === REQUEST_STATUS_UNNECESSARY ? 'granted' : 'not_determined'
    }
    return result
  }

  return {
    async getAvailability() {
      return (await client.isHealthDataAvailableAsync())
        ? { kind: 'available', source: 'healthkit' }
        : { kind: 'unavailable', reason: 'unsupported_platform' }
    },

    getPermissions: permissions,

    async requestPermissions(metrics) {
      await client.requestAuthorization({ toRead: metrics.map((metric) => IDENTIFIER[metric]) })
      return permissions(metrics)
    },

    async readDailyTotals(from, to, metrics) {
      const totals: DailyHealthTotal[] = []
      for (const date of eachLocalDate(from, to)) {
        const { start, end } = localDayRange(date)
        const total: DailyHealthTotal = { date }
        for (const metric of metrics) {
          const response = await client.queryStatisticsForQuantity(IDENTIFIER[metric], ['cumulativeSum'], {
            filter: { date: { startDate: start, endDate: end } },
            unit: UNIT[metric],
          })
          const value = response.sumQuantity?.quantity
          if (typeof value !== 'number') continue
          if (metric === 'steps') total.steps = value
          else if (metric === 'distance') total.distanceM = value
          else total.activeMinutes = value
        }
        totals.push(total)
      }
      return totals
    },

    openSystemSettings: () => client.openHealthSettings(),
  }
}
