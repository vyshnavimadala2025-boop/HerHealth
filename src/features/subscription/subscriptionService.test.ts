import { beforeEach, describe, expect, it, vi } from 'vitest'

/**
 * Stage 6A rewrite — subscriptions has no client-facing INSERT/UPDATE/
 * DELETE policy any more (0046_subscription_security_boundary.sql), so
 * activatePlan()/cancelSubscription() no longer call
 * `.from('subscriptions').update(...)`. They call a SECURITY DEFINER RPC
 * and then re-read the row via getSubscription(). The old mocks
 * (subscriptions.update()/plans.select('id')) are gone; only
 * subscriptions.select() (read) and supabase.rpc() (mutate) are mocked now.
 */

// subscriptions.select(...).eq(...).maybeSingle() — getSubscription()
const maybeSingleMock = vi.fn()
const eqSelectMock = vi.fn(() => ({ maybeSingle: maybeSingleMock }))
const subscriptionsSelectMock = vi.fn(() => ({ eq: eqSelectMock }))

const fromMock = vi.fn((_table: string) => ({ select: subscriptionsSelectMock }))

// supabase.rpc('downgrade_own_subscription_to_free' | 'cancel_own_subscription')
const rpcMock = vi.fn((_fn: string): { error: { message: string } | null } => ({ error: null }))

vi.mock('@/lib/supabaseClient', () => ({
  supabase: {
    from: (table: string) => fromMock(table),
    rpc: (fn: string) => rpcMock(fn),
  },
}))

const { getSubscription, activatePlan, cancelSubscription } = await import(
  '@/features/subscription/subscriptionService'
)

const ROW = {
  user_id: 'user-1',
  status: 'free',
  billing_interval: null,
  current_period_end: null,
  cancel_at_period_end: false,
  trial_end: null,
  pending_plan_id: null,
  pending_billing_interval: null,
  plans: [{ slug: 'free' }],
}

beforeEach(() => {
  fromMock.mockClear()
  subscriptionsSelectMock.mockClear()
  eqSelectMock.mockClear()
  maybeSingleMock.mockReset()
  rpcMock.mockClear()
  rpcMock.mockImplementation(() => ({ error: null }))
})

describe('getSubscription', () => {
  it('maps a found row to the camelCase Subscription shape, reading planId from the embedded plans relation', async () => {
    maybeSingleMock.mockResolvedValue({ data: ROW, error: null })
    const result = await getSubscription('user-1')
    expect(fromMock).toHaveBeenCalledWith('subscriptions')
    expect(eqSelectMock).toHaveBeenCalledWith('user_id', 'user-1')
    expect(result).toEqual({
      userId: 'user-1',
      planId: 'free',
      status: 'free',
      billingInterval: null,
      currentPeriodEnd: null,
      cancelAtPeriodEnd: false,
      trialEnd: null,
      pendingPlanId: null,
      pendingBillingInterval: null,
    })
  })

  it('returns null when no row exists yet (not an error)', async () => {
    maybeSingleMock.mockResolvedValue({ data: null, error: null })
    const result = await getSubscription('user-1')
    expect(result).toBeNull()
  })

  it('throws a friendly error when the query fails', async () => {
    maybeSingleMock.mockResolvedValue({ data: null, error: { message: 'boom' } })
    await expect(getSubscription('user-1')).rejects.toThrow('Unable to load your subscription')
  })

  it('falls back to the free plan if the embedded plans relation is unexpectedly empty (defensive only — the FK guarantees this cannot happen with real data)', async () => {
    maybeSingleMock.mockResolvedValue({ data: { ...ROW, plans: [] }, error: null })
    const result = await getSubscription('user-1')
    expect(result?.planId).toBe('free')
  })

  it('Stage 6E-3: maps a non-null pending_plan_id/pending_billing_interval — the signal a checkout was started but not yet confirmed', async () => {
    maybeSingleMock.mockResolvedValue({
      data: { ...ROW, pending_plan_id: 'plan-premium-uuid', pending_billing_interval: 'monthly' },
      error: null,
    })
    const result = await getSubscription('user-1')
    expect(result?.pendingPlanId).toBe('plan-premium-uuid')
    expect(result?.pendingBillingInterval).toBe('monthly')
  })
})

describe('activatePlan', () => {
  it('free: calls the downgrade_own_subscription_to_free RPC (no arguments) and re-reads the row', async () => {
    maybeSingleMock.mockResolvedValue({ data: ROW, error: null })
    const result = await activatePlan('user-1', 'free')
    expect(rpcMock).toHaveBeenCalledWith('downgrade_own_subscription_to_free')
    expect(fromMock).toHaveBeenCalledWith('subscriptions')
    expect(result.planId).toBe('free')
  })

  it('free: throws a friendly error when the RPC fails, and does not attempt to re-read', async () => {
    rpcMock.mockImplementation(() => ({ error: { message: 'boom' } }))
    await expect(activatePlan('user-1', 'free')).rejects.toThrow('We could not update your plan')
    expect(maybeSingleMock).not.toHaveBeenCalled()
  })

  it('SECURITY: premium is rejected client-side without ever calling any RPC or write path — there is no self-service path to paid access', async () => {
    await expect(activatePlan('user-1', 'premium')).rejects.toThrow('requires checkout')
    expect(rpcMock).not.toHaveBeenCalled()
    expect(fromMock).not.toHaveBeenCalled()
  })
})

describe('cancelSubscription', () => {
  it('calls the cancel_own_subscription RPC (no arguments) and re-reads the row', async () => {
    maybeSingleMock.mockResolvedValue({
      data: { ...ROW, status: 'cancelled', cancel_at_period_end: true, plans: [{ slug: 'premium' }] },
      error: null,
    })
    const result = await cancelSubscription('user-1')
    expect(rpcMock).toHaveBeenCalledWith('cancel_own_subscription')
    expect(result.cancelAtPeriodEnd).toBe(true)
    expect(result.status).toBe('cancelled')
  })

  it('throws a friendly error when the RPC fails, and does not attempt to re-read', async () => {
    rpcMock.mockImplementation(() => ({ error: { message: 'boom' } }))
    await expect(cancelSubscription('user-1')).rejects.toThrow('We could not cancel your subscription')
    expect(maybeSingleMock).not.toHaveBeenCalled()
  })
})
