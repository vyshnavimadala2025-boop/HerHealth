import { beforeEach, describe, expect, it, vi } from 'vitest'

/**
 * Tests for the client layer of admin_list_subscriptions (0052). Same
 * documented scope boundary as adminPlansService.test.ts (the closest
 * precedent for testing an RPC-calling admin service in this codebase):
 * COVERED here — the frontend calls the right RPC with the right
 * parameters, correctly maps a successful response, and propagates (never
 * swallows) an RPC error. NOT independently live-tested here: is_admin()
 * enforcement inside the SQL function itself — that's covered by
 * 0052_admin_subscription_visibility.sql's own structural test file, per
 * this project's established, disclosed no-local-Postgres limitation.
 */

const rpcResult = { current: { data: null as unknown, error: null as unknown } }
const rpcMock = vi.fn((..._args: unknown[]) => Promise.resolve(rpcResult.current))

vi.mock('@/lib/supabaseClient', () => ({
  supabase: { rpc: (...args: unknown[]) => rpcMock(...args) },
}))

const { listAdminSubscriptions } = await import('@/features/admin/subscriptions/adminSubscriptionsService')

beforeEach(() => {
  rpcMock.mockClear()
  rpcResult.current = { data: null, error: null }
})

const ROW = {
  user_id: 'user-1',
  full_name: 'Jane Doe',
  email: 'jane@example.com',
  plan_slug: 'premium',
  plan_name: 'Premium',
  status: 'active',
  billing_interval: 'monthly',
  provider: 'razorpay',
  provider_subscription_id: 'sub_123',
  current_period_start: '2026-01-01T00:00:00Z',
  current_period_end: '2026-02-01T00:00:00Z',
  cancel_at_period_end: false,
  cancelled_at: null,
  updated_at: '2026-01-01T00:00:00Z',
  total_count: 1,
}

describe('listAdminSubscriptions', () => {
  it('calls admin_list_subscriptions with the exact expected parameter names', async () => {
    rpcResult.current = { data: [ROW], error: null }

    await listAdminSubscriptions({
      search: '  jane  ',
      status: 'active',
      provider: 'razorpay',
      sort: 'newest',
      page: 2,
      pageSize: 25,
    })

    expect(rpcMock).toHaveBeenCalledWith('admin_list_subscriptions', {
      p_search: 'jane',
      p_status: 'active',
      p_provider: 'razorpay',
      p_sort: 'newest',
      p_page: 2,
      p_page_size: 25,
    })
  })

  it('sends null for an empty/whitespace-only search, not an empty string', async () => {
    rpcResult.current = { data: [], error: null }
    await listAdminSubscriptions({ search: '   ', status: 'all', provider: 'all', sort: 'newest', page: 1, pageSize: 25 })
    expect(rpcMock).toHaveBeenCalledWith('admin_list_subscriptions', expect.objectContaining({ p_search: null }))
  })

  it('maps a successful response to camelCase rows and reads totalCount from the window column', async () => {
    rpcResult.current = { data: [ROW], error: null }

    const result = await listAdminSubscriptions({
      search: '',
      status: 'all',
      provider: 'all',
      sort: 'newest',
      page: 1,
      pageSize: 25,
    })

    expect(result.totalCount).toBe(1)
    expect(result.rows).toEqual([
      {
        userId: 'user-1',
        fullName: 'Jane Doe',
        email: 'jane@example.com',
        planSlug: 'premium',
        planName: 'Premium',
        status: 'active',
        billingInterval: 'monthly',
        provider: 'razorpay',
        providerSubscriptionId: 'sub_123',
        currentPeriodStart: '2026-01-01T00:00:00Z',
        currentPeriodEnd: '2026-02-01T00:00:00Z',
        cancelAtPeriodEnd: false,
        cancelledAt: null,
        updatedAt: '2026-01-01T00:00:00Z',
      },
    ])
  })

  it('returns an empty result with totalCount 0 when there are no matching rows', async () => {
    rpcResult.current = { data: [], error: null }
    const result = await listAdminSubscriptions({ search: '', status: 'all', provider: 'all', sort: 'newest', page: 1, pageSize: 25 })
    expect(result).toEqual({ rows: [], totalCount: 0 })
  })

  it('propagates an RPC error rather than swallowing it — this is how a 42501 (non-admin) rejection surfaces client-side', async () => {
    rpcResult.current = { data: null, error: { message: 'admin access required', code: '42501' } }
    await expect(
      listAdminSubscriptions({ search: '', status: 'all', provider: 'all', sort: 'newest', page: 1, pageSize: 25 }),
    ).rejects.toMatchObject({ code: '42501' })
  })
})
