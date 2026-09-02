/**
 * Service-level tests for journalService.ts. Mocks the Supabase query
 * builder as a thenable chain object (every method returns itself; the
 * chain resolves via its own `.then`, matching how supabase-js's real
 * builder can be awaited directly without a terminal call). This lets
 * each test assert exactly which filters (`.eq('user_id', ...)` etc.)
 * were actually applied — the ownership-scoping behavior itself, not
 * just the returned data.
 */
import {
  getJournalEntries,
  getJournalEntry,
  createJournalEntry,
  updateJournalEntry,
  deleteJournalEntry,
} from './journalService'

function createQueryMock(result: { data?: unknown; error?: unknown; count?: number }) {
  const calls: Record<string, unknown[][]> = {}
  const chain: Record<string, unknown> = {}
  const methods = ['select', 'insert', 'update', 'delete', 'eq', 'order', 'range', 'limit', 'maybeSingle', 'single']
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

describe('getJournalEntries', () => {
  it('scopes the query to the given user and returns mapped entries', async () => {
    const { chain, calls } = createQueryMock({
      data: [{ id: '1', title: 'T', content: 'C', entry_date: '2026-08-29', created_at: 'a', updated_at: 'b' }],
      error: null,
    })
    mockFrom.mockReturnValue(chain)

    const result = await getJournalEntries('user-1', { limit: 20, offset: 0 })

    expect(mockFrom).toHaveBeenCalledWith('journal_entries')
    expect(calls.eq).toContainEqual(['user_id', 'user-1'])
    expect(result).toEqual([{ id: '1', title: 'T', content: 'C', entryDate: '2026-08-29', createdAt: 'a', updatedAt: 'b' }])
  })

  it('throws a safe generic message on error, never the raw Supabase error', async () => {
    const { chain } = createQueryMock({ data: null, error: { message: 'permission denied for table journal_entries' } })
    mockFrom.mockReturnValue(chain)

    await expect(getJournalEntries('user-1', { limit: 20, offset: 0 })).rejects.toThrow(
      'Unable to load your journal entries. Please try again.',
    )
  })
})

describe('getJournalEntry', () => {
  it('scopes by both id and user_id (ownership enforced in the query itself, not only by RLS)', async () => {
    const { chain, calls } = createQueryMock({
      data: { id: '1', title: 'T', content: 'C', entry_date: '2026-08-29', created_at: 'a', updated_at: 'b' },
      error: null,
    })
    mockFrom.mockReturnValue(chain)

    await getJournalEntry('user-1', 'entry-1')

    expect(calls.eq).toContainEqual(['id', 'entry-1'])
    expect(calls.eq).toContainEqual(['user_id', 'user-1'])
  })

  it('returns null when no row matches (not an error)', async () => {
    const { chain } = createQueryMock({ data: null, error: null })
    mockFrom.mockReturnValue(chain)

    const result = await getJournalEntry('user-1', 'missing-entry')
    expect(result).toBeNull()
  })
})

describe('createJournalEntry', () => {
  it('inserts with the given user_id and returns the mapped entry', async () => {
    const { chain, calls } = createQueryMock({
      data: { id: '1', title: 'My title', content: 'My content', entry_date: '2026-08-29', created_at: 'a', updated_at: 'b' },
      error: null,
    })
    mockFrom.mockReturnValue(chain)

    const result = await createJournalEntry('user-1', { title: 'My title', content: 'My content', entryDate: '2026-08-29' })

    expect(calls.insert).toEqual([[{ user_id: 'user-1', title: 'My title', content: 'My content', entry_date: '2026-08-29' }]])
    expect(result.title).toBe('My title')
  })

  it('throws a safe message on failure', async () => {
    const { chain } = createQueryMock({ data: null, error: { message: 'constraint violation' } })
    mockFrom.mockReturnValue(chain)

    await expect(createJournalEntry('user-1', { title: 'T', content: 'C', entryDate: '2026-08-29' })).rejects.toThrow(
      'We could not save your journal entry. Please try again.',
    )
  })
})

describe('updateJournalEntry', () => {
  it('scopes the update to both id and user_id', async () => {
    const { chain, calls } = createQueryMock({
      data: { id: '1', title: 'Updated', content: 'C', entry_date: '2026-08-29', created_at: 'a', updated_at: 'b' },
      error: null,
    })
    mockFrom.mockReturnValue(chain)

    await updateJournalEntry('user-1', 'entry-1', { title: 'Updated', content: 'C', entryDate: '2026-08-29' })

    expect(calls.eq).toContainEqual(['id', 'entry-1'])
    expect(calls.eq).toContainEqual(['user_id', 'user-1'])
  })
})

describe('deleteJournalEntry', () => {
  it('scopes the delete to both id and user_id', async () => {
    const { chain, calls } = createQueryMock({ error: null })
    mockFrom.mockReturnValue(chain)

    await deleteJournalEntry('user-1', 'entry-1')

    expect(calls.eq).toContainEqual(['id', 'entry-1'])
    expect(calls.eq).toContainEqual(['user_id', 'user-1'])
  })

  it('throws a safe message on failure', async () => {
    const { chain } = createQueryMock({ error: { message: 'network error' } })
    mockFrom.mockReturnValue(chain)

    await expect(deleteJournalEntry('user-1', 'entry-1')).rejects.toThrow('We could not delete your journal entry. Please try again.')
  })
})
