import { describe, expect, it, vi, beforeEach } from 'vitest'

/**
 * RQ-05: the SIRILA Intelligence tables (held migrations 0028+) may not exist
 * in a database. The list/get services must then throw FeatureUnavailableError,
 * so pages show a calm "not available yet" state, while every other error
 * keeps its normal message and retry.
 */

const result = { data: null as unknown, error: null as unknown }
const chain: Record<string, unknown> = {}
for (const m of ['select', 'eq', 'order', 'limit']) chain[m] = vi.fn(() => chain)
chain.maybeSingle = vi.fn(() => Promise.resolve(result))
chain.then = (resolve: (v: unknown) => unknown, reject: (e: unknown) => unknown) => Promise.resolve(result).then(resolve, reject)

vi.mock('@/lib/supabaseClient', () => ({ supabase: { from: vi.fn(() => chain) } }))

const { listConversations, getConversation, getMessages } = await import('@/features/aiIntelligence/conversationService')
const { listMemory } = await import('@/features/aiIntelligence/memoryService')
const { listJournalEntries } = await import('@/features/aiIntelligence/symptomJournalService')
const { FeatureUnavailableError } = await import('@/lib/supabaseErrors')

const calls: Array<[string, () => Promise<unknown>]> = [
  ['listConversations', () => listConversations('u1')],
  ['getConversation', () => getConversation('c1')],
  ['getMessages', () => getMessages('c1')],
  ['listMemory', () => listMemory('u1')],
  ['listJournalEntries', () => listJournalEntries('u1')],
]

beforeEach(() => {
  result.data = null
  result.error = null
})

describe('AI services when the tables are missing (RQ-05)', () => {
  it.each(calls)('%s throws FeatureUnavailableError for PGRST205', async (_name, call) => {
    result.error = { code: 'PGRST205', message: "Could not find the table 'public.ai_conversations' in the schema cache" }
    await expect(call()).rejects.toBeInstanceOf(FeatureUnavailableError)
  })

  it.each(calls)('%s keeps a normal error (not "unavailable") for a permission error', async (_name, call) => {
    result.error = { code: '42501', message: 'permission denied' }
    const error = await call().catch((e: unknown) => e)
    expect(error).toBeInstanceOf(Error)
    expect(error).not.toBeInstanceOf(FeatureUnavailableError)
  })
})
