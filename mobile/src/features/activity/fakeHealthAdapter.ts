import type {
  DailyHealthTotal,
  HealthAdapter,
  HealthAvailability,
  HealthMetric,
  MetricPermission,
} from './healthAdapter'

export interface FakeHealthAdapterOptions {
  availability?: HealthAvailability
  /** What requestPermissions grants for each metric. */
  grants?: Partial<Record<HealthMetric, MetricPermission>>
  totals?: DailyHealthTotal[]
  failRead?: boolean
}

/** In-memory adapter for tests and previews. Records calls so tests can assert what was read. */
export function createFakeHealthAdapter(options: FakeHealthAdapterOptions = {}) {
  const availability: HealthAvailability = options.availability ?? { kind: 'available', source: 'healthkit' }
  let permissions: Record<HealthMetric, MetricPermission> = {
    steps: 'not_determined',
    distance: 'not_determined',
    activeMinutes: 'not_determined',
  }
  const readCalls: { from: string; to: string; metrics: HealthMetric[] }[] = []

  const adapter: HealthAdapter = {
    getAvailability: async () => availability,
    getPermissions: async () => ({ ...permissions }),
    requestPermissions: async (metrics) => {
      for (const metric of metrics) permissions = { ...permissions, [metric]: options.grants?.[metric] ?? 'granted' }
      return { ...permissions }
    },
    readDailyTotals: async (from, to, metrics) => {
      readCalls.push({ from, to, metrics })
      if (options.failRead) throw new Error('read failed')
      return (options.totals ?? []).filter((total) => total.date >= from && total.date <= to)
    },
    openSystemSettings: async () => {},
  }
  return { adapter, readCalls }
}
