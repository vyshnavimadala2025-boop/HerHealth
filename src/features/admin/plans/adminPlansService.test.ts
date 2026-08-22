import { beforeEach, describe, expect, it, vi } from 'vitest'

/**
 * Tests for the client layer of the Stage 5 admin plan RPCs (0045). Same
 * documented scope boundary as adminAiSafetyService.test.ts (the closest
 * precedent for testing an RPC-calling admin service in this codebase):
 *
 * COVERED here: the frontend calls the right RPC with the right
 * parameters, correctly maps a successful response, and propagates
 * (never swallows) an RPC error — which is how a non-admin/unauthenticated
 * caller's 42501 rejection actually surfaces client-side.
 *
 * NOT covered here, and not independently live-tested: the actual
 * is_admin() enforcement inside the SQL functions, or the table-level
 * CHECK/UNIQUE constraint enforcement (duplicate slug, invalid price,
 * etc.). This project has no Supabase CLI, no service-role key, and no
 * local Postgres available to this test environment — migrations are
 * applied manually via the Supabase SQL Editor, and 0045 has not been
 * applied yet. Confidence that enforcement works comes from: (1) every
 * RPC body is structurally identical in shape to admin_update_feedback()
 * (0027), already live-verified working correctly earlier in this
 * project; (2) 0045_admin_plan_management.test.ts (migration source-scan)
 * proves the is_admin() check exists and runs before any input is used,
 * and that the constraints referenced below exist in the table
 * definitions.
 */

const singleMock = vi.fn()
const rpcListResult = { current: { data: null as unknown, error: null as unknown } }
const rpcMock = vi.fn((..._args: unknown[]) => {
  const builder = {
    single: singleMock,
    then: (resolve: (value: unknown) => unknown, reject?: (reason: unknown) => unknown) =>
      Promise.resolve(rpcListResult.current).then(resolve, reject),
  }
  return builder
})

const eqMock = vi.fn()
const orderMock = vi.fn()
const selectMock = vi.fn(() => ({ eq: eqMock, order: orderMock }))
const fromMock = vi.fn((..._args: unknown[]) => ({ select: selectMock }))

vi.mock('@/lib/supabaseClient', () => ({
  supabase: {
    rpc: (...args: unknown[]) => rpcMock(...args),
    from: (...args: unknown[]) => fromMock(...args),
  },
}))

const {
  listAdminPlans,
  createAdminPlan,
  updateAdminPlan,
  setAdminPlanActive,
  listAdminFeatures,
  listAdminPlanEntitlements,
  upsertAdminPlanEntitlement,
} = await import('@/features/admin/plans/adminPlansService')

beforeEach(() => {
  rpcMock.mockClear()
  singleMock.mockReset()
  fromMock.mockClear()
  selectMock.mockClear()
  eqMock.mockReset()
  orderMock.mockReset()
  rpcListResult.current = { data: null, error: null }
})

const PLAN_ROW = {
  id: 'plan-1',
  name: 'Free',
  slug: 'free',
  description: 'Essential wellness',
  monthly_price: 0,
  yearly_price: 0,
  currency: 'USD',
  trial_days: null,
  display_order: 0,
  is_active: true,
  entitlement_count: 4,
  created_at: '2026-01-01T00:00:00Z',
  updated_at: '2026-01-01T00:00:00Z',
}

describe('listAdminPlans', () => {
  it('calls admin_list_plans with no parameters and maps every field, including inactive plans', async () => {
    rpcListResult.current = { data: [PLAN_ROW, { ...PLAN_ROW, id: 'plan-2', slug: 'premium', is_active: false }], error: null }

    const result = await listAdminPlans()

    expect(rpcMock).toHaveBeenCalledWith('admin_list_plans')
    expect(result).toEqual([
      {
        id: 'plan-1',
        name: 'Free',
        slug: 'free',
        description: 'Essential wellness',
        monthlyPrice: 0,
        yearlyPrice: 0,
        currency: 'USD',
        trialDays: null,
        displayOrder: 0,
        isActive: true,
        entitlementCount: 4,
        createdAt: '2026-01-01T00:00:00Z',
        updatedAt: '2026-01-01T00:00:00Z',
      },
      expect.objectContaining({ id: 'plan-2', slug: 'premium', isActive: false }),
    ])
  })

  it('propagates an RPC error rather than swallowing it', async () => {
    rpcListResult.current = { data: null, error: { code: '42501', message: 'admin access required' } }

    await expect(listAdminPlans()).rejects.toMatchObject({ code: '42501' })
  })

  it('returns an empty array, not an error, when data is null but there is no error', async () => {
    rpcListResult.current = { data: null, error: null }

    const result = await listAdminPlans()

    expect(result).toEqual([])
  })
})

describe('createAdminPlan', () => {
  it('calls admin_create_plan with every field mapped to its snake_case RPC parameter', async () => {
    singleMock.mockResolvedValue({
      data: {
        id: 'plan-new',
        name: 'Team',
        slug: 'team',
        description: null,
        monthly_price: 19.99,
        yearly_price: 199,
        currency: 'USD',
        trial_days: 14,
        display_order: 2,
        is_active: true,
        created_at: '2026-01-02T00:00:00Z',
        updated_at: '2026-01-02T00:00:00Z',
      },
      error: null,
    })

    const result = await createAdminPlan({
      name: 'Team',
      slug: 'team',
      description: null,
      monthlyPrice: 19.99,
      yearlyPrice: 199,
      currency: 'USD',
      trialDays: 14,
      displayOrder: 2,
    })

    expect(rpcMock).toHaveBeenCalledWith('admin_create_plan', {
      p_name: 'Team',
      p_slug: 'team',
      p_description: null,
      p_monthly_price: 19.99,
      p_yearly_price: 199,
      p_currency: 'USD',
      p_trial_days: 14,
      p_display_order: 2,
    })
    expect(result).toEqual({
      id: 'plan-new',
      name: 'Team',
      slug: 'team',
      description: null,
      monthlyPrice: 19.99,
      yearlyPrice: 199,
      currency: 'USD',
      trialDays: 14,
      displayOrder: 2,
      isActive: true,
      createdAt: '2026-01-02T00:00:00Z',
      updatedAt: '2026-01-02T00:00:00Z',
    })
    // A created plan carries no entitlementCount from the RPC — the
    // caller (useAdminPlans) is responsible for treating a new plan as 0.
    expect(result).not.toHaveProperty('entitlementCount')
  })

  it('propagates a duplicate-slug (or any other constraint) violation rather than swallowing it', async () => {
    singleMock.mockResolvedValue({
      data: null,
      error: { code: '23505', message: 'duplicate key value violates unique constraint "plans_slug_key"' },
    })

    await expect(
      createAdminPlan({
        name: 'Free',
        slug: 'free',
        description: null,
        monthlyPrice: 0,
        yearlyPrice: 0,
        currency: 'USD',
        trialDays: null,
        displayOrder: 0,
      }),
    ).rejects.toMatchObject({ code: '23505' })
  })
})

describe('updateAdminPlan', () => {
  it('calls admin_update_plan with the plan id and every field, and never sends is_active', async () => {
    singleMock.mockResolvedValue({
      data: {
        id: 'plan-1',
        name: 'Free',
        slug: 'free',
        description: 'Updated description',
        monthly_price: 0,
        yearly_price: 0,
        currency: 'USD',
        trial_days: 7,
        display_order: 0,
        is_active: true,
        updated_at: '2026-01-03T00:00:00Z',
      },
      error: null,
    })

    await updateAdminPlan('plan-1', {
      name: 'Free',
      slug: 'free',
      description: 'Updated description',
      monthlyPrice: 0,
      yearlyPrice: 0,
      currency: 'USD',
      trialDays: 7,
      displayOrder: 0,
    })

    const call = rpcMock.mock.calls.find((c) => c[0] === 'admin_update_plan')
    expect(call).toBeTruthy()
    expect(call?.[1]).toMatchObject({ p_plan_id: 'plan-1', p_trial_days: 7 })
    expect(call?.[1]).not.toHaveProperty('p_is_active')
  })
})

describe('setAdminPlanActive', () => {
  it('calls admin_set_plan_active with only the plan id and target state', async () => {
    singleMock.mockResolvedValue({ data: { id: 'plan-1', is_active: false, updated_at: '2026-01-04T00:00:00Z' }, error: null })

    const result = await setAdminPlanActive('plan-1', false)

    expect(rpcMock).toHaveBeenCalledWith('admin_set_plan_active', { p_plan_id: 'plan-1', p_is_active: false })
    expect(result).toEqual({ id: 'plan-1', isActive: false, updatedAt: '2026-01-04T00:00:00Z' })
  })
})

describe('upsertAdminPlanEntitlement', () => {
  it('calls admin_upsert_plan_entitlement with plan/feature ids, enabled, and limit', async () => {
    singleMock.mockResolvedValue({
      data: {
        id: 'ent-1',
        plan_id: 'plan-1',
        feature_id: 'feat-1',
        enabled: true,
        limit_value: 10,
        updated_at: '2026-01-05T00:00:00Z',
      },
      error: null,
    })

    const result = await upsertAdminPlanEntitlement('plan-1', 'feat-1', true, 10)

    expect(rpcMock).toHaveBeenCalledWith('admin_upsert_plan_entitlement', {
      p_plan_id: 'plan-1',
      p_feature_id: 'feat-1',
      p_enabled: true,
      p_limit_value: 10,
    })
    expect(result).toEqual({
      id: 'ent-1',
      planId: 'plan-1',
      featureId: 'feat-1',
      enabled: true,
      limitValue: 10,
      updatedAt: '2026-01-05T00:00:00Z',
    })
  })

  it('propagates a foreign-key violation (bogus plan/feature id) rather than swallowing it', async () => {
    singleMock.mockResolvedValue({ data: null, error: { code: '23503', message: 'foreign key violation' } })

    await expect(upsertAdminPlanEntitlement('bad-plan', 'bad-feature', true, null)).rejects.toMatchObject({ code: '23503' })
  })
})

describe('listAdminFeatures', () => {
  it('reads feature_catalog directly (no RPC) and maps every field', async () => {
    orderMock.mockResolvedValue({
      data: [{ id: 'feat-1', key: 'ai_chat', name: 'SIRILA AI chat', description: null, category: null, is_active: true }],
      error: null,
    })

    const result = await listAdminFeatures()

    expect(fromMock).toHaveBeenCalledWith('feature_catalog')
    expect(result).toEqual([{ id: 'feat-1', key: 'ai_chat', name: 'SIRILA AI chat', description: null, category: null, isActive: true }])
  })

  it('throws a friendly error when the read fails', async () => {
    orderMock.mockResolvedValue({ data: null, error: { message: 'boom' } })

    await expect(listAdminFeatures()).rejects.toThrow('Unable to load features')
  })
})

describe('listAdminPlanEntitlements', () => {
  it('reads plan_entitlements directly, scoped to the given plan id', async () => {
    eqMock.mockResolvedValue({
      data: [{ id: 'ent-1', plan_id: 'plan-1', feature_id: 'feat-1', enabled: true, limit_value: null, updated_at: '2026-01-06T00:00:00Z' }],
      error: null,
    })

    const result = await listAdminPlanEntitlements('plan-1')

    expect(fromMock).toHaveBeenCalledWith('plan_entitlements')
    expect(eqMock).toHaveBeenCalledWith('plan_id', 'plan-1')
    expect(result).toEqual([{ id: 'ent-1', planId: 'plan-1', featureId: 'feat-1', enabled: true, limitValue: null, updatedAt: '2026-01-06T00:00:00Z' }])
  })
})
