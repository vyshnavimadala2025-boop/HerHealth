/**
 * Service-level tests for cycleTrackingService.ts — same thenable
 * query-builder mock pattern as journalService.test.ts, asserting exactly
 * which filters were applied (ownership scoping), not just returned data.
 */
import { getPeriodRecords, createPeriodRecord, updatePeriodRecord, deletePeriodRecord } from './cycleTrackingService'

function createQueryMock(result: { data?: unknown; error?: unknown }) {
  const calls: Record<string, unknown[][]> = {}
  const chain: Record<string, unknown> = {}
  const methods = ['select', 'insert', 'update', 'delete', 'eq', 'order', 'single']
  for (const method of methods) {
    calls[method] = []
    chain[method] = (...args: unknown[]) => {
      calls[method].push(args)
      return chain
    }
  }
  chain.then = (resolve: (value: typeof result) => void) => resolve(result)
  return { chain, calls }
}

const mockFrom = jest.fn()
jest.mock('../../lib/supabaseClient', () => ({
  supabase: { from: (...args: unknown[]) => mockFrom(...args) },
}))

beforeEach(() => {
  mockFrom.mockReset()
})

describe('getPeriodRecords', () => {
  it('scopes the query to the given user and orders by start_date descending', async () => {
    const { chain, calls } = createQueryMock({
      data: [{ id: '1', start_date: '2026-08-01', end_date: '2026-08-05', note: null, created_at: 'a', updated_at: 'b' }],
      error: null,
    })
    mockFrom.mockReturnValue(chain)

    const result = await getPeriodRecords('user-1')

    expect(mockFrom).toHaveBeenCalledWith('period_records')
    expect(calls.eq).toContainEqual(['user_id', 'user-1'])
    expect(calls.order).toContainEqual(['start_date', { ascending: false }])
    expect(result).toEqual([{ id: '1', startDate: '2026-08-01', endDate: '2026-08-05', note: null, createdAt: 'a', updatedAt: 'b' }])
  })

  it('throws a safe generic message on error, never the raw Supabase error', async () => {
    const { chain } = createQueryMock({ data: null, error: { message: 'duplicate key value violates unique constraint' } })
    mockFrom.mockReturnValue(chain)

    await expect(getPeriodRecords('user-1')).rejects.toThrow('Unable to load your period history. Please try again.')
  })
})

describe('createPeriodRecord', () => {
  it('inserts with the given user_id and returns the mapped record', async () => {
    const { chain, calls } = createQueryMock({
      data: { id: '1', start_date: '2026-08-01', end_date: null, note: null, created_at: 'a', updated_at: 'b' },
      error: null,
    })
    mockFrom.mockReturnValue(chain)

    const result = await createPeriodRecord('user-1', { startDate: '2026-08-01', endDate: null, note: null })

    expect(calls.insert).toEqual([[{ user_id: 'user-1', start_date: '2026-08-01', end_date: null, note: null }]])
    expect(result.startDate).toBe('2026-08-01')
  })

  it('throws a safe message on failure (e.g. the unique-start-date constraint)', async () => {
    const { chain } = createQueryMock({ data: null, error: { message: 'period_records_user_start_date_unique' } })
    mockFrom.mockReturnValue(chain)

    await expect(createPeriodRecord('user-1', { startDate: '2026-08-01', endDate: null, note: null })).rejects.toThrow(
      'We could not save your period record. Please try again.',
    )
  })
})

describe('updatePeriodRecord', () => {
  it('scopes the update to both id and user_id', async () => {
    const { chain, calls } = createQueryMock({
      data: { id: '1', start_date: '2026-08-02', end_date: null, note: null, created_at: 'a', updated_at: 'b' },
      error: null,
    })
    mockFrom.mockReturnValue(chain)

    const result = await updatePeriodRecord('user-1', 'record-1', { startDate: '2026-08-02', endDate: null, note: null })

    expect(calls.eq).toContainEqual(['id', 'record-1'])
    expect(calls.eq).toContainEqual(['user_id', 'user-1'])
    expect(calls.update).toEqual([[{ start_date: '2026-08-02', end_date: null, note: null }]])
    expect(result).toEqual({ id: '1', startDate: '2026-08-02', endDate: null, note: null, createdAt: 'a', updatedAt: 'b' })
  })

  it('throws a safe message on failure', async () => {
    const { chain } = createQueryMock({ data: null, error: { message: 'network error' } })
    mockFrom.mockReturnValue(chain)

    await expect(updatePeriodRecord('user-1', 'record-1', { startDate: '2026-08-02', endDate: null, note: null })).rejects.toThrow(
      'We could not update your period record. Please try again.',
    )
  })
})

describe('deletePeriodRecord', () => {
  it('scopes the delete to both id and user_id', async () => {
    const { chain, calls } = createQueryMock({ error: null })
    mockFrom.mockReturnValue(chain)

    await deletePeriodRecord('user-1', 'record-1')

    expect(calls.eq).toContainEqual(['id', 'record-1'])
    expect(calls.eq).toContainEqual(['user_id', 'user-1'])
  })

  it('throws a safe message on failure', async () => {
    const { chain } = createQueryMock({ error: { message: 'network error' } })
    mockFrom.mockReturnValue(chain)

    await expect(deletePeriodRecord('user-1', 'record-1')).rejects.toThrow('We could not delete your period record. Please try again.')
  })
})
