import { beforeEach, describe, expect, it, vi } from 'vitest'

// plans.select(...).eq(...).order(...)
const plansOrderMock = vi.fn()
const plansEqMock = vi.fn(() => ({ order: plansOrderMock }))
const plansSelectMock = vi.fn(() => ({ eq: plansEqMock }))

// plan_entitlements.select(...).eq(...)
const entitlementsEqMock = vi.fn()
const entitlementsSelectMock = vi.fn(() => ({ eq: entitlementsEqMock }))

const fromMock = vi.fn((table: string) => {
  if (table === 'plans') return { select: plansSelectMock }
  return { select: entitlementsSelectMock }
})

vi.mock('@/lib/supabaseClient', () => ({
  supabase: { from: (table: string) => fromMock(table) },
}))

const { getPlans } = await import('@/features/subscription/plansService')

const FREE_PLAN_ROW = {
  id: 'plan-free-uuid',
  slug: 'free',
  name: 'Free',
  description: 'Free plan description',
  monthly_price: 0,
  yearly_price: 0,
  currency: 'USD',
  display_order: 0,
  is_active: true,
}

const PREMIUM_PLAN_ROW = {
  id: 'plan-premium-uuid',
  slug: 'premium',
  name: 'Premium',
  description: 'Premium plan description',
  monthly_price: 9.99,
  yearly_price: 89,
  currency: 'USD',
  display_order: 1,
  is_active: true,
}

beforeEach(() => {
  fromMock.mockClear()
  plansSelectMock.mockClear()
  plansEqMock.mockClear()
  plansOrderMock.mockReset()
  entitlementsSelectMock.mockClear()
  entitlementsEqMock.mockReset()
})

describe('getPlans', () => {
  it('queries plans filtered to active, ordered by display_order, and entitlements filtered to enabled', async () => {
    plansOrderMock.mockResolvedValue({ data: [], error: null })
    entitlementsEqMock.mockResolvedValue({ data: [], error: null })

    await getPlans()

    expect(fromMock).toHaveBeenCalledWith('plans')
    expect(fromMock).toHaveBeenCalledWith('plan_entitlements')
    expect(plansEqMock).toHaveBeenCalledWith('is_active', true)
    expect(plansOrderMock).toHaveBeenCalledWith('display_order')
    expect(entitlementsEqMock).toHaveBeenCalledWith('enabled', true)
  })

  it('maps plan rows and groups their entitlements by plan_id, resolving feature key + label', async () => {
    plansOrderMock.mockResolvedValue({ data: [FREE_PLAN_ROW, PREMIUM_PLAN_ROW], error: null })
    entitlementsEqMock.mockResolvedValue({
      data: [
        {
          plan_id: 'plan-free-uuid',
          enabled: true,
          limit_value: null,
          feature_catalog: [{ key: 'core_tracking', name: 'Core health tracking' }],
        },
        {
          plan_id: 'plan-free-uuid',
          enabled: true,
          limit_value: 10,
          feature_catalog: [{ key: 'ai_chat', name: 'SIRILA AI chat' }],
        },
        {
          plan_id: 'plan-premium-uuid',
          enabled: true,
          limit_value: null,
          feature_catalog: [{ key: 'advanced_insights', name: 'Advanced AI insights' }],
        },
      ],
      error: null,
    })

    const result = await getPlans()

    expect(result).toEqual([
      {
        uuid: 'plan-free-uuid',
        slug: 'free',
        name: 'Free',
        description: 'Free plan description',
        monthlyPrice: 0,
        yearlyPrice: 0,
        currency: 'USD',
        displayOrder: 0,
        isActive: true,
        features: [
          { key: 'core_tracking', label: 'Core health tracking' },
          { key: 'ai_chat', label: 'SIRILA AI chat' },
        ],
        limits: { ai_chat: 10 },
      },
      {
        uuid: 'plan-premium-uuid',
        slug: 'premium',
        name: 'Premium',
        description: 'Premium plan description',
        monthlyPrice: 9.99,
        yearlyPrice: 89,
        currency: 'USD',
        displayOrder: 1,
        isActive: true,
        features: [{ key: 'advanced_insights', label: 'Advanced AI insights' }],
        limits: {},
      },
    ])
  })

  it('a plan with no entitlement rows gets empty features and limits, not an error', async () => {
    plansOrderMock.mockResolvedValue({ data: [FREE_PLAN_ROW], error: null })
    entitlementsEqMock.mockResolvedValue({ data: [], error: null })

    const result = await getPlans()

    expect(result).toEqual([expect.objectContaining({ features: [], limits: {} })])
  })

  it('throws a friendly error when the plans query fails', async () => {
    plansOrderMock.mockResolvedValue({ data: null, error: { message: 'boom' } })
    entitlementsEqMock.mockResolvedValue({ data: [], error: null })

    await expect(getPlans()).rejects.toThrow('Unable to load subscription plans')
  })

  it('throws a friendly error when the entitlements query fails', async () => {
    plansOrderMock.mockResolvedValue({ data: [FREE_PLAN_ROW], error: null })
    entitlementsEqMock.mockResolvedValue({ data: null, error: { message: 'boom' } })

    await expect(getPlans()).rejects.toThrow('Unable to load subscription plans')
  })
})
