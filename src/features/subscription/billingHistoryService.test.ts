import { beforeEach, describe, expect, it, vi } from 'vitest'

/**
 * Tests for the client layer of list_own_subscription_events (0053). Same
 * documented scope boundary as adminSubscriptionsService.test.ts: COVERED
 * here — the frontend calls the right RPC with the right parameters,
 * correctly maps a successful response, and propagates (never swallows) an
 * RPC error. NOT independently live-tested here: auth.uid() scoping inside
 * the SQL function itself — that's covered by
 * 0053_billing_history_visibility.sql's own structural test file, per this
 * project's established, disclosed no-local-Postgres limitation.
 */

const rpcResult = { current: { data: null as unknown, error: null as unknown } }
const rpcMock = vi.fn((..._args: unknown[]) => Promise.resolve(rpcResult.current))

vi.mock('@/lib/supabaseClient', () => ({
  supabase: { rpc: (...args: unknown[]) => rpcMock(...args) },
}))

const { listBillingHistory } = await import('@/features/subscription/billingHistoryService')

beforeEach(() => {
  rpcMock.mockClear()
  rpcResult.current = { data: null, error: null }
})

const ROW = {
  event_type: 'payment_verified',
  occurred_at: '2026-01-01T00:00:00Z',
  provider_payment_id: 'pay_abc123',
  total_count: 1,
}

describe('listBillingHistory', () => {
  it('calls list_own_subscription_events with exactly p_page/p_page_size — no user id, no search/filter', async () => {
    rpcResult.current = { data: [ROW], error: null }

    await listBillingHistory(2, 25)

    expect(rpcMock).toHaveBeenCalledWith('list_own_subscription_events', {
      p_page: 2,
      p_page_size: 25,
    })
  })

  it('maps a successful response to camelCase rows and reads totalCount from the window column', async () => {
    rpcResult.current = { data: [ROW], error: null }

    const result = await listBillingHistory(1, 25)

    expect(result.totalCount).toBe(1)
    expect(result.rows).toEqual([
      {
        eventType: 'payment_verified',
        occurredAt: '2026-01-01T00:00:00Z',
        providerPaymentId: 'pay_abc123',
      },
    ])
  })

  it('maps a non-payment_verified row with a null providerPaymentId', async () => {
    rpcResult.current = {
      data: [{ ...ROW, event_type: 'subscription.charged', provider_payment_id: null }],
      error: null,
    }

    const result = await listBillingHistory(1, 25)
    expect(result.rows[0].providerPaymentId).toBeNull()
  })

  it('returns an empty result with totalCount 0 when there are no matching rows', async () => {
    rpcResult.current = { data: [], error: null }
    const result = await listBillingHistory(1, 25)
    expect(result).toEqual({ rows: [], totalCount: 0 })
  })

  it('propagates an RPC error rather than swallowing it', async () => {
    rpcResult.current = { data: null, error: { message: 'boom', code: '500' } }
    await expect(listBillingHistory(1, 25)).rejects.toMatchObject({ code: '500' })
  })
})
