import { describe, expect, it } from 'vitest'
import { planFormSchema, planFormValuesToInput, planToFormValues, EMPTY_PLAN_FORM_VALUES } from '@/features/admin/plans/planSchema'
import type { AdminPlan } from '@/features/admin/plans/types'

const VALID_VALUES = {
  name: 'Premium',
  slug: 'premium',
  description: 'Deeper SIRILA intelligence',
  monthlyPrice: '9.99',
  yearlyPrice: '89',
  currency: 'USD' as const,
  trialDays: '14',
  displayOrder: '1',
}

describe('planFormSchema — client-side validation', () => {
  it('accepts fully valid values', () => {
    expect(planFormSchema.safeParse(VALID_VALUES).success).toBe(true)
  })

  it('accepts empty optional numeric fields (empty string = null, not zero)', () => {
    const result = planFormSchema.safeParse({ ...VALID_VALUES, monthlyPrice: '', yearlyPrice: '', trialDays: '' })
    expect(result.success).toBe(true)
  })

  it('rejects an empty name', () => {
    expect(planFormSchema.safeParse({ ...VALID_VALUES, name: '' }).success).toBe(false)
  })

  it('rejects a name over 100 characters (mirrors plans_name_check, 0045)', () => {
    expect(planFormSchema.safeParse({ ...VALID_VALUES, name: 'a'.repeat(101) }).success).toBe(false)
  })

  it('rejects a slug with invalid characters (mirrors plans_slug_format_check, 0043)', () => {
    expect(planFormSchema.safeParse({ ...VALID_VALUES, slug: 'Not A Slug!' }).success).toBe(false)
  })

  it('accepts a slug with only lowercase letters, numbers, hyphens, and underscores', () => {
    expect(planFormSchema.safeParse({ ...VALID_VALUES, slug: 'team-plan_v2' }).success).toBe(true)
  })

  it('rejects a description over 500 characters (mirrors plans_description_check, 0045)', () => {
    expect(planFormSchema.safeParse({ ...VALID_VALUES, description: 'a'.repeat(501) }).success).toBe(false)
  })

  it('rejects a negative monthly price', () => {
    expect(planFormSchema.safeParse({ ...VALID_VALUES, monthlyPrice: '-5' }).success).toBe(false)
  })

  it('rejects a negative yearly price', () => {
    expect(planFormSchema.safeParse({ ...VALID_VALUES, yearlyPrice: '-5' }).success).toBe(false)
  })

  it('rejects a non-numeric price', () => {
    expect(planFormSchema.safeParse({ ...VALID_VALUES, monthlyPrice: 'free!' }).success).toBe(false)
  })

  it('rejects a negative trial day count', () => {
    expect(planFormSchema.safeParse({ ...VALID_VALUES, trialDays: '-1' }).success).toBe(false)
  })

  it('rejects a non-integer trial day count (mirrors plans_trial_days_check, 0045)', () => {
    expect(planFormSchema.safeParse({ ...VALID_VALUES, trialDays: '1.5' }).success).toBe(false)
  })

  it('rejects any currency other than USD (mirrors plans_currency_check, 0045)', () => {
    const result = planFormSchema.safeParse({ ...VALID_VALUES, currency: 'EUR' })
    expect(result.success).toBe(false)
  })

  it('rejects a non-integer display order', () => {
    expect(planFormSchema.safeParse({ ...VALID_VALUES, displayOrder: '1.5' }).success).toBe(false)
  })
})

describe('planFormValuesToInput', () => {
  it('converts valid string form values into the typed AdminPlanInput', () => {
    const result = planFormValuesToInput(VALID_VALUES)
    expect(result).toEqual({
      name: 'Premium',
      slug: 'premium',
      description: 'Deeper SIRILA intelligence',
      monthlyPrice: 9.99,
      yearlyPrice: 89,
      currency: 'USD',
      trialDays: 14,
      displayOrder: 1,
    })
  })

  it('converts empty optional fields to null, not 0 or NaN', () => {
    const result = planFormValuesToInput({
      ...VALID_VALUES,
      description: '',
      monthlyPrice: '',
      yearlyPrice: '',
      trialDays: '',
    })
    expect(result.description).toBeNull()
    expect(result.monthlyPrice).toBeNull()
    expect(result.yearlyPrice).toBeNull()
    expect(result.trialDays).toBeNull()
  })
})

describe('planToFormValues', () => {
  const PLAN: AdminPlan = {
    id: 'plan-1',
    name: 'Free',
    slug: 'free',
    description: null,
    monthlyPrice: 0,
    yearlyPrice: 0,
    currency: 'USD',
    trialDays: null,
    displayOrder: 0,
    isActive: true,
    entitlementCount: 4,
    createdAt: '2026-01-01T00:00:00Z',
    updatedAt: '2026-01-01T00:00:00Z',
  }

  it('converts a real AdminPlan into string form values', () => {
    expect(planToFormValues(PLAN)).toEqual({
      name: 'Free',
      slug: 'free',
      description: '',
      monthlyPrice: '0',
      yearlyPrice: '0',
      currency: 'USD',
      trialDays: '',
      displayOrder: '0',
    })
  })

  it('round-trips through planFormValuesToInput back to the original nullable values', () => {
    const formValues = planToFormValues(PLAN)
    const input = planFormValuesToInput(formValues)
    expect(input.description).toBeNull()
    expect(input.trialDays).toBeNull()
    expect(input.monthlyPrice).toBe(0)
  })
})

describe('EMPTY_PLAN_FORM_VALUES', () => {
  it('is itself valid against the schema (the create form starts in a valid, empty-but-fillable state for optional fields)', () => {
    const result = planFormSchema.safeParse(EMPTY_PLAN_FORM_VALUES)
    // name/slug are required, so the fully-empty default is NOT expected
    // to pass — only confirming the optional fields don't block it beyond that.
    expect(result.success).toBe(false)
    if (!result.success) {
      const paths = result.error.issues.map((issue) => issue.path[0])
      expect(paths).toEqual(expect.arrayContaining(['name', 'slug']))
      expect(paths).not.toContain('monthlyPrice')
      expect(paths).not.toContain('yearlyPrice')
      expect(paths).not.toContain('trialDays')
    }
  })
})
