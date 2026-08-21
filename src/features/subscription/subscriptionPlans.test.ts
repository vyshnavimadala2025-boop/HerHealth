import { describe, expect, it } from 'vitest'
import { mergePlanPresentation } from '@/features/subscription/subscriptionPlans'
import type { PlanRecord } from '@/features/subscription/plansService'

function fakePlanRecord(overrides: Partial<PlanRecord> = {}): PlanRecord {
  return {
    uuid: 'some-uuid',
    slug: 'free',
    name: 'Free',
    description: 'A plan',
    monthlyPrice: 0,
    yearlyPrice: 0,
    currency: 'USD',
    displayOrder: 0,
    isActive: true,
    features: [],
    limits: {},
    ...overrides,
  }
}

describe('mergePlanPresentation', () => {
  it('attaches known presentation copy for the free slug', () => {
    const merged = mergePlanPresentation(fakePlanRecord({ slug: 'free' }))
    expect(merged.tagline).toBe('Essential wellness')
    expect(merged.ctaLabel).toBe('Continue Free')
    expect(merged.highlighted).toBe(false)
  })

  it('attaches known presentation copy for the premium slug', () => {
    const merged = mergePlanPresentation(fakePlanRecord({ slug: 'premium' }))
    expect(merged.tagline).toBe('Deeper SIRILA intelligence')
    expect(merged.ctaLabel).toBe('Start Premium')
    expect(merged.highlighted).toBe(true)
  })

  it('preserves every database-backed field unchanged', () => {
    const record = fakePlanRecord({
      uuid: 'abc-123',
      slug: 'premium',
      name: 'Premium',
      description: 'Unlock more',
      monthlyPrice: 9.99,
      yearlyPrice: 89,
      currency: 'USD',
      displayOrder: 1,
      isActive: true,
      features: [{ key: 'ai_chat', label: 'SIRILA AI chat' }],
      limits: { ai_chat: 10 },
    })
    const merged = mergePlanPresentation(record)
    expect(merged).toMatchObject(record)
  })

  it('falls back to functional, non-throwing copy for an unrecognized slug rather than crashing', () => {
    // Cast needed only because PlanId is intentionally a closed union today —
    // this simulates a plan seeded via SQL/admin tooling ahead of a matching
    // PLAN_PRESENTATION entry, which mergePlanPresentation must survive.
    const record = fakePlanRecord({ slug: 'enterprise' as PlanRecord['slug'], name: 'Enterprise' })
    const merged = mergePlanPresentation(record)
    expect(merged.tagline).toBe('Enterprise')
    expect(merged.ctaLabel).toBe('Choose Enterprise')
    expect(merged.highlighted).toBe(false)
  })
})
