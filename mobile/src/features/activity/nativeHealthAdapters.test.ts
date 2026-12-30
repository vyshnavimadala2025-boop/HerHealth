import {
  createHealthConnectAdapter,
  SDK_AVAILABLE,
  SDK_UNAVAILABLE_PROVIDER_UPDATE_REQUIRED,
  type HealthConnectAggregate,
  type HealthConnectClient,
} from './healthConnectAdapter'
import { createHealthKitAdapter, REQUEST_STATUS_SHOULD_REQUEST, REQUEST_STATUS_UNNECESSARY, type HealthKitClient } from './healthKitAdapter'
import { eachLocalDate, localDayRange } from './healthDates'

describe('healthDates', () => {
  it('lists local dates inclusively, across a month end', () => {
    expect(eachLocalDate('2026-12-30', '2027-01-01')).toEqual(['2026-12-30', '2026-12-31', '2027-01-01'])
    expect(eachLocalDate('2026-12-31', '2026-12-30')).toEqual([])
  })

  it('gives a local midnight-to-midnight range', () => {
    const { start, end } = localDayRange('2026-12-30')
    expect([start.getDate(), start.getHours(), end.getDate(), end.getHours()]).toEqual([30, 0, 31, 0])
  })
})

function healthConnectClient(overrides: Partial<HealthConnectClient> = {}): HealthConnectClient {
  return {
    getSdkStatus: jest.fn(async () => SDK_AVAILABLE),
    initialize: jest.fn(async () => true),
    getGrantedPermissions: jest.fn(async () => [
      { accessType: 'read' as const, recordType: 'Steps' },
      { accessType: 'read' as const, recordType: 'Distance' },
    ]),
    requestPermission: jest.fn(async () => [{ accessType: 'read' as const, recordType: 'Steps' }]),
    aggregateRecord: jest.fn(async ({ recordType }): Promise<HealthConnectAggregate> => {
      if (recordType === 'Steps') return { dataOrigins: ['com.google.android.apps.fitness'], COUNT_TOTAL: 6420 }
      return { dataOrigins: [], DISTANCE: { inMeters: 0 } }
    }),
    openHealthConnectSettings: jest.fn(),
    ...overrides,
  }
}

describe('Health Connect adapter', () => {
  it('reports availability from the SDK status', async () => {
    expect(await createHealthConnectAdapter(healthConnectClient()).getAvailability()).toEqual({
      kind: 'available',
      source: 'health_connect',
    })
    const outdated = healthConnectClient({ getSdkStatus: async () => SDK_UNAVAILABLE_PROVIDER_UPDATE_REQUIRED })
    expect(await createHealthConnectAdapter(outdated).getAvailability()).toEqual({
      kind: 'unavailable',
      reason: 'provider_update_required',
    })
    expect(await createHealthConnectAdapter(healthConnectClient({ getSdkStatus: async () => 1 })).getAvailability()).toEqual({
      kind: 'unavailable',
      reason: 'unsupported_platform',
    })
  })

  it('requests read access only, and marks refused metrics as denied', async () => {
    const client = healthConnectClient()
    const result = await createHealthConnectAdapter(client).requestPermissions(['steps', 'activeMinutes'])
    expect(client.requestPermission).toHaveBeenCalledWith([
      { accessType: 'read', recordType: 'Steps' },
      { accessType: 'read', recordType: 'ExerciseSession' },
    ])
    expect(result).toEqual({ steps: 'granted', distance: 'not_determined', activeMinutes: 'denied' })
  })

  it('reads only granted types, and a day with no contributing app is not 0', async () => {
    const client = healthConnectClient()
    const totals = await createHealthConnectAdapter(client).readDailyTotals('2026-12-29', '2026-12-30', [
      'steps',
      'distance',
      'activeMinutes',
    ])
    expect(totals).toEqual([
      { date: '2026-12-29', steps: 6420 },
      { date: '2026-12-30', steps: 6420 },
    ])
    const types = (client.aggregateRecord as jest.Mock).mock.calls.map(([request]) => request.recordType)
    expect(types).not.toContain('ExerciseSession')
  })

  it('converts exercise seconds to minutes', async () => {
    const client = healthConnectClient({
      getGrantedPermissions: async () => [{ accessType: 'read', recordType: 'ExerciseSession' }],
      aggregateRecord: async () => ({ dataOrigins: ['app'], EXERCISE_DURATION_TOTAL: { inSeconds: 1800 } }),
    })
    expect(await createHealthConnectAdapter(client).readDailyTotals('2026-12-30', '2026-12-30', ['activeMinutes'])).toEqual([
      { date: '2026-12-30', activeMinutes: 30 },
    ])
  })
})

function healthKitClient(overrides: Partial<HealthKitClient> = {}): HealthKitClient {
  return {
    isHealthDataAvailableAsync: jest.fn(async () => true),
    getRequestStatusForAuthorization: jest.fn(async () => REQUEST_STATUS_UNNECESSARY),
    requestAuthorization: jest.fn(async () => true),
    queryStatisticsForQuantity: jest.fn(async (identifier) =>
      identifier === 'HKQuantityTypeIdentifierStepCount' ? { sumQuantity: { quantity: 8012 } } : {},
    ),
    openHealthSettings: jest.fn(async () => {}),
    ...overrides,
  }
}

describe('HealthKit adapter', () => {
  it('reports availability', async () => {
    expect(await createHealthKitAdapter(healthKitClient()).getAvailability()).toEqual({ kind: 'available', source: 'healthkit' })
    expect(
      await createHealthKitAdapter(healthKitClient({ isHealthDataAvailableAsync: async () => false })).getAvailability(),
    ).toEqual({ kind: 'unavailable', reason: 'unsupported_platform' })
  })

  it('asks for read access only, never write', async () => {
    const client = healthKitClient()
    await createHealthKitAdapter(client).requestPermissions(['steps', 'distance'])
    expect(client.requestAuthorization).toHaveBeenCalledWith({
      toRead: ['HKQuantityTypeIdentifierStepCount', 'HKQuantityTypeIdentifierDistanceWalkingRunning'],
    })
  })

  it('treats "still needs asking" as not determined', async () => {
    const client = healthKitClient({ getRequestStatusForAuthorization: async () => REQUEST_STATUS_SHOULD_REQUEST })
    expect(await createHealthKitAdapter(client).getPermissions(['steps'])).toEqual({
      steps: 'not_determined',
      distance: 'not_determined',
      activeMinutes: 'not_determined',
    })
  })

  it('reads daily sums in the right units and leaves missing values out', async () => {
    const client = healthKitClient()
    const totals = await createHealthKitAdapter(client).readDailyTotals('2026-12-30', '2026-12-30', ['steps', 'distance'])
    expect(totals).toEqual([{ date: '2026-12-30', steps: 8012 }])
    const units = (client.queryStatisticsForQuantity as jest.Mock).mock.calls.map(([, , options]) => options.unit)
    expect(units).toEqual(['count', 'm'])
  })
})
