import { beforeEach, describe, expect, it, vi } from 'vitest'

// subscriptions.select(...).eq(...).maybeSingle()
const maybeSingleMock = vi.fn()
const eqSelectMock = vi.fn(() => ({ maybeSingle: maybeSingleMock }))
const subscriptionsSelectMock = vi.fn(() => ({ eq: eqSelectMock }))

// subscriptions.update(...).eq(...).select(...).single()
const singleMock = vi.fn()
const selectAfterUpdateMock = vi.fn(() => ({ single: singleMock }))
const updateEqMock = vi.fn(() => ({ select: selectAfterUpdateMock }))
const updateMock = vi.fn((_payload: Record<string, unknown>) => ({ eq: updateEqMock }))

// plans.select('id').eq('slug', planId).single() — resolvePlanUuid()
const planSingleMock = vi.fn()
const planEqMock = vi.fn(() => ({ single: planSingleMock }))
const plansSelectMock = vi.fn(() => ({ eq: planEqMock }))

// .from() behaves differently per table, same as the real Supabase client would route them.
const fromMock = vi.fn((table: string) => {
  if (table === 'plans') return { select: plansSelectMock }
  return { select: subscriptionsSelectMock, update: updateMock }
})

vi.mock('@/lib/supabaseClient', () => ({
  supabase: { from: (table: string) => fromMock(table) },
}))

const { getSubscription, activatePlan, cancelSubscription } = await import(
  '@/features/subscription/subscriptionService'
)

const FREE_PLAN_UUID = '11111111-1111-1111-1111-111111111111'
const PREMIUM_PLAN_UUID = '22222222-2222-2222-2222-222222222222'

// Shape returned by Supabase once plan_id is a uuid FK (Stage 2) — the
// related plan is embedded as `plans: [{ slug }]` (an array, since this
// project's untyped Supabase client can't infer to-one cardinality from
// the select string — see subscriptionService.ts's SubscriptionRow
// comment), not a raw plan_id column.
const ROW = {
  user_id: 'user-1',
  status: 'free',
  billing_interval: null,
  current_period_end: null,
  cancel_at_period_end: false,
  plans: [{ slug: 'free' }],
}

beforeEach(() => {
  fromMock.mockClear()
  subscriptionsSelectMock.mockClear()
  eqSelectMock.mockClear()
  maybeSingleMock.mockReset()
  updateMock.mockClear()
  updateEqMock.mockClear()
  selectAfterUpdateMock.mockClear()
  singleMock.mockReset()
  plansSelectMock.mockClear()
  planEqMock.mockClear()
  planSingleMock.mockReset()
  // Default: resolving any plan slug succeeds as the free plan's uuid —
  // individual tests override this when they need the premium uuid.
  planSingleMock.mockResolvedValue({ data: { id: FREE_PLAN_UUID }, error: null })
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
})

describe('activatePlan', () => {
  it('resolves the plan slug to its database uuid before writing, then writes that uuid as plan_id', async () => {
    planSingleMock.mockResolvedValue({ data: { id: PREMIUM_PLAN_UUID }, error: null })
    singleMock.mockResolvedValue({
      data: { ...ROW, status: 'active', billing_interval: 'yearly', plans: [{ slug: 'premium' }] },
      error: null,
    })
    const result = await activatePlan('user-1', 'premium', 'yearly')
    expect(fromMock).toHaveBeenCalledWith('plans')
    expect(planEqMock).toHaveBeenCalledWith('slug', 'premium')
    expect(updateMock).toHaveBeenCalledWith(
      expect.objectContaining({
        plan_id: PREMIUM_PLAN_UUID,
        status: 'active',
        billing_interval: 'yearly',
        cancel_at_period_end: false,
      }),
    )
    expect(result.planId).toBe('premium')
    expect(result.status).toBe('active')
  })

  it('activating free forces status free and billing_interval null regardless of what was passed', async () => {
    singleMock.mockResolvedValue({ data: ROW, error: null })
    await activatePlan('user-1', 'free', 'yearly')
    expect(planEqMock).toHaveBeenCalledWith('slug', 'free')
    expect(updateMock).toHaveBeenCalledWith(
      expect.objectContaining({
        plan_id: FREE_PLAN_UUID,
        status: 'free',
        billing_interval: null,
        current_period_end: null,
      }),
    )
  })

  it('activating premium sets a real current_period_end roughly one interval out, not null', async () => {
    planSingleMock.mockResolvedValue({ data: { id: PREMIUM_PLAN_UUID }, error: null })
    singleMock.mockResolvedValue({ data: { ...ROW, status: 'active', plans: [{ slug: 'premium' }] }, error: null })
    const before = Date.now()
    await activatePlan('user-1', 'premium', 'monthly')
    const payload = updateMock.mock.calls[0][0] as { current_period_end: string }
    expect(payload.current_period_end).not.toBeNull()
    const endMs = new Date(payload.current_period_end).getTime()
    // Roughly 30 days out (28-31 depending on the current month) — not exact, just proving it's a real future date, not a placeholder.
    const daysOut = (endMs - before) / (1000 * 60 * 60 * 24)
    expect(daysOut).toBeGreaterThan(27)
    expect(daysOut).toBeLessThan(32)
  })

  it('throws a friendly error when the plan slug cannot be resolved to a uuid', async () => {
    planSingleMock.mockResolvedValue({ data: null, error: { message: 'boom' } })
    await expect(activatePlan('user-1', 'premium', 'monthly')).rejects.toThrow('We could not update your plan')
    expect(updateMock).not.toHaveBeenCalled()
  })

  it('throws a friendly error when the update fails', async () => {
    singleMock.mockResolvedValue({ data: null, error: { message: 'boom' } })
    await expect(activatePlan('user-1', 'premium', 'monthly')).rejects.toThrow('We could not update your plan')
  })
})

describe('cancelSubscription', () => {
  it('sets cancel_at_period_end true and status cancelled, without touching plan_id or looking up any plan', async () => {
    singleMock.mockResolvedValue({ data: { ...ROW, status: 'cancelled', cancel_at_period_end: true }, error: null })
    const result = await cancelSubscription('user-1')
    expect(updateMock).toHaveBeenCalledWith({ cancel_at_period_end: true, status: 'cancelled' })
    expect(fromMock).not.toHaveBeenCalledWith('plans')
    expect(result.cancelAtPeriodEnd).toBe(true)
  })
})
