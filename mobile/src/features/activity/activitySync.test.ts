import { createFakeHealthAdapter } from './fakeHealthAdapter'
import { createUnavailableHealthAdapter } from './healthAdapter'
import { syncActivity, toUpsertRows } from './activitySync'

const now = () => new Date('2026-12-30T08:00:00Z')

describe('toUpsertRows', () => {
  it('keeps missing values null and drops empty days', () => {
    const rows = toUpsertRows(
      [
        { date: '2026-12-29', steps: 4200.4 },
        { date: '2026-12-30' },
        { date: '2026-12-28', steps: 0, distanceM: 10.6 },
      ],
      'healthkit',
      'Asia/Kolkata',
      '2026-12-30T08:00:00.000Z',
    )
    expect(rows).toEqual([
      { activity_date: '2026-12-29', source: 'healthkit', steps: 4200, distance_m: null, active_minutes: null, timezone: 'Asia/Kolkata', synced_at: '2026-12-30T08:00:00.000Z' },
      { activity_date: '2026-12-28', source: 'healthkit', steps: 0, distance_m: 11, active_minutes: null, timezone: 'Asia/Kolkata', synced_at: '2026-12-30T08:00:00.000Z' },
    ])
  })
})

describe('syncActivity', () => {
  it('reports unavailable without reading anything while no package is installed', async () => {
    const upsert = jest.fn()
    const result = await syncActivity({ adapter: createUnavailableHealthAdapter(), upsert, today: '2026-12-30', firstSync: true })
    expect(result).toEqual({ kind: 'unavailable', reason: 'not_built_yet' })
    expect(upsert).not.toHaveBeenCalled()
  })

  it('does not read or prompt when no metric is granted', async () => {
    const { adapter, readCalls } = createFakeHealthAdapter()
    const upsert = jest.fn()
    expect(await syncActivity({ adapter, upsert, today: '2026-12-30', firstSync: true })).toEqual({ kind: 'no_permission' })
    expect(readCalls).toHaveLength(0)
  })

  it('reads 7 days on first sync, only the granted metrics, and upserts with the platform source', async () => {
    const { adapter, readCalls } = createFakeHealthAdapter({
      availability: { kind: 'available', source: 'health_connect' },
      grants: { steps: 'granted', distance: 'denied', activeMinutes: 'granted' },
      totals: [
        { date: '2026-12-23', steps: 1 },
        { date: '2026-12-24', steps: 5000, activeMinutes: 30 },
        { date: '2026-12-30', steps: 1200 },
      ],
    })
    await adapter.requestPermissions(['steps', 'distance', 'activeMinutes'])
    const upsert = jest.fn().mockResolvedValue(undefined)
    const result = await syncActivity({ adapter, upsert, today: '2026-12-30', firstSync: true, timezone: 'Asia/Kolkata', now })
    expect(readCalls).toEqual([{ from: '2026-12-24', to: '2026-12-30', metrics: ['steps', 'activeMinutes'] }])
    expect(result).toEqual({ kind: 'synced', source: 'health_connect', days: 2 })
    expect(upsert.mock.calls[0][0].map((row: { activity_date: string; source: string }) => [row.activity_date, row.source])).toEqual([
      ['2026-12-24', 'health_connect'],
      ['2026-12-30', 'health_connect'],
    ])
  })

  it('re-reads only today and yesterday on routine syncs, across a year boundary', async () => {
    const { adapter, readCalls } = createFakeHealthAdapter()
    await adapter.requestPermissions(['steps'])
    await syncActivity({ adapter, upsert: jest.fn(), today: '2027-01-01', firstSync: false })
    expect(readCalls[0]).toMatchObject({ from: '2026-12-31', to: '2027-01-01' })
  })

  it('returns a friendly error and writes nothing when the read fails', async () => {
    const { adapter } = createFakeHealthAdapter({ failRead: true })
    await adapter.requestPermissions(['steps'])
    const upsert = jest.fn()
    expect(await syncActivity({ adapter, upsert, today: '2026-12-30', firstSync: false })).toEqual({ kind: 'error', message: 'Couldn\u2019t sync — try again.' })
    expect(upsert).not.toHaveBeenCalled()
  })

  it('skips the write when the platform has no data', async () => {
    const { adapter } = createFakeHealthAdapter({ totals: [] })
    await adapter.requestPermissions(['steps'])
    const upsert = jest.fn()
    expect(await syncActivity({ adapter, upsert, today: '2026-12-30', firstSync: true })).toEqual({ kind: 'synced', source: 'healthkit', days: 0 })
    expect(upsert).not.toHaveBeenCalled()
  })
})
