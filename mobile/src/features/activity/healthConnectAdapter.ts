import type {
  DailyHealthTotal,
  HealthAdapter,
  HealthAvailability,
  HealthMetric,
  MetricPermission,
} from './healthAdapter'
import { eachLocalDate, localDayRange } from './healthDates'

/**
 * Android Health Connect adapter (react-native-health-connect 5.2.0, pinned
 * because 6.x needs React Native >= 0.89). Read-only: SIRILA asks only for
 * READ_STEPS, READ_DISTANCE and READ_EXERCISE (see app.json) and never
 * writes. No background access is requested; sync runs while the app is open.
 *
 * The package is reached through the small client below so the logic can be
 * tested without a device; createPlatformHealthAdapter() supplies the real one.
 */

export type HealthConnectRecordType = 'Steps' | 'Distance' | 'ExerciseSession'

interface HealthConnectPermission {
  accessType: 'read' | 'write'
  recordType: string
}

/** The subset of the aggregate result SIRILA reads. */
export interface HealthConnectAggregate {
  dataOrigins: string[]
  COUNT_TOTAL?: number
  DISTANCE?: { inMeters: number }
  EXERCISE_DURATION_TOTAL?: { inSeconds: number }
}

export interface HealthConnectClient {
  /** SdkAvailabilityStatus: 1 unavailable, 2 provider update required, 3 available. */
  getSdkStatus(): Promise<number>
  initialize(): Promise<boolean>
  getGrantedPermissions(): Promise<HealthConnectPermission[]>
  requestPermission(permissions: { accessType: 'read'; recordType: HealthConnectRecordType }[]): Promise<HealthConnectPermission[]>
  aggregateRecord(request: {
    recordType: HealthConnectRecordType
    timeRangeFilter: { operator: 'between'; startTime: string; endTime: string }
  }): Promise<HealthConnectAggregate>
  openHealthConnectSettings(): void
}

export const SDK_AVAILABLE = 3
export const SDK_UNAVAILABLE_PROVIDER_UPDATE_REQUIRED = 2

const RECORD_TYPE: Record<HealthMetric, HealthConnectRecordType> = {
  steps: 'Steps',
  distance: 'Distance',
  activeMinutes: 'ExerciseSession',
}

function readValue(metric: HealthMetric, result: HealthConnectAggregate): number | undefined {
  // No contributing app means no data for that day — not zero.
  if (!result.dataOrigins || result.dataOrigins.length === 0) return undefined
  if (metric === 'steps') return result.COUNT_TOTAL
  if (metric === 'distance') return result.DISTANCE?.inMeters
  const seconds = result.EXERCISE_DURATION_TOTAL?.inSeconds
  return typeof seconds === 'number' ? seconds / 60 : undefined
}

export function createHealthConnectAdapter(client: HealthConnectClient): HealthAdapter {
  let initialized = false

  async function ensureInitialized(): Promise<boolean> {
    if (!initialized) initialized = await client.initialize()
    return initialized
  }

  async function grantedTypes(): Promise<Set<string>> {
    const granted = await client.getGrantedPermissions()
    return new Set(granted.filter((p) => p.accessType === 'read').map((p) => p.recordType))
  }

  function toPermissions(
    metrics: HealthMetric[],
    granted: Set<string>,
    // Android doesn't say whether an ungranted permission was refused or never asked.
    otherwise: MetricPermission,
  ): Record<HealthMetric, MetricPermission> {
    const result: Record<HealthMetric, MetricPermission> = {
      steps: 'not_determined',
      distance: 'not_determined',
      activeMinutes: 'not_determined',
    }
    for (const metric of metrics) result[metric] = granted.has(RECORD_TYPE[metric]) ? 'granted' : otherwise
    return result
  }

  return {
    async getAvailability(): Promise<HealthAvailability> {
      const status = await client.getSdkStatus()
      if (status === SDK_UNAVAILABLE_PROVIDER_UPDATE_REQUIRED) {
        return { kind: 'unavailable', reason: 'provider_update_required' }
      }
      if (status !== SDK_AVAILABLE || !(await ensureInitialized())) {
        return { kind: 'unavailable', reason: 'unsupported_platform' }
      }
      return { kind: 'available', source: 'health_connect' }
    },

    async getPermissions(metrics) {
      if (!(await ensureInitialized())) return toPermissions(metrics, new Set(), 'not_determined')
      return toPermissions(metrics, await grantedTypes(), 'not_determined')
    },

    async requestPermissions(metrics) {
      if (!(await ensureInitialized())) return toPermissions(metrics, new Set(), 'not_determined')
      const granted = await client.requestPermission(
        metrics.map((metric) => ({ accessType: 'read' as const, recordType: RECORD_TYPE[metric] })),
      )
      return toPermissions(metrics, new Set(granted.filter((p) => p.accessType === 'read').map((p) => p.recordType)), 'denied')
    },

    async readDailyTotals(from, to, metrics) {
      if (!(await ensureInitialized())) return []
      // Reading a type without permission throws, so read only what was granted.
      const granted = await grantedTypes()
      const readable = metrics.filter((metric) => granted.has(RECORD_TYPE[metric]))
      const totals: DailyHealthTotal[] = []
      for (const date of eachLocalDate(from, to)) {
        const { start, end } = localDayRange(date)
        const total: DailyHealthTotal = { date }
        for (const metric of readable) {
          const result = await client.aggregateRecord({
            recordType: RECORD_TYPE[metric],
            timeRangeFilter: { operator: 'between', startTime: start.toISOString(), endTime: end.toISOString() },
          })
          const value = readValue(metric, result)
          if (typeof value !== 'number') continue
          if (metric === 'steps') total.steps = value
          else if (metric === 'distance') total.distanceM = value
          else total.activeMinutes = value
        }
        totals.push(total)
      }
      return totals
    },

    async openSystemSettings() {
      client.openHealthConnectSettings()
    },
  }
}
