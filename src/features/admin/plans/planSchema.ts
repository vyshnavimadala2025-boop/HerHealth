import { z } from 'zod'
import type { AdminPlan, AdminPlanInput } from '@/features/admin/plans/types'

/**
 * Client-side validation for the admin plan create/edit form — for UX
 * only (immediate feedback, no round trip needed to catch an empty name).
 * The RPCs' own table constraints (plans_name_check, plans_slug_format_check,
 * plans_currency_check, plans_trial_days_check, etc. — 0045) remain the
 * authoritative check; this schema deliberately mirrors those same rules
 * rather than inventing stricter or looser ones, so client and server
 * never disagree about what's valid.
 *
 * Numeric fields are kept as strings through react-hook-form (HTML inputs
 * are always strings) and converted at the form/service boundary
 * (planFormValuesToInput below) — not via zod's own coercion — so an
 * in-progress "12." or an empty field reads as a normal string the user
 * is still typing, not a coercion error mid-keystroke.
 */
export const planFormSchema = z.object({
  name: z.string().trim().min(1, 'Name is required').max(100, 'Name must be 100 characters or fewer'),
  slug: z
    .string()
    .trim()
    .min(1, 'Slug is required')
    .regex(/^[a-z0-9_-]+$/, 'Use only lowercase letters, numbers, hyphens, and underscores'),
  description: z.string().trim().max(500, 'Description must be 500 characters or fewer'),
  monthlyPrice: z
    .string()
    .trim()
    .refine((value) => value === '' || (!Number.isNaN(Number(value)) && Number(value) >= 0), 'Enter a valid non-negative price'),
  yearlyPrice: z
    .string()
    .trim()
    .refine((value) => value === '' || (!Number.isNaN(Number(value)) && Number(value) >= 0), 'Enter a valid non-negative price'),
  // Fixed to the one value plans_currency_check (0045) allows — see that
  // migration's header comment for why USD-only is the deliberate,
  // conservative choice rather than an invented multi-currency list.
  currency: z.literal('USD'),
  trialDays: z
    .string()
    .trim()
    .refine(
      (value) => value === '' || (Number.isInteger(Number(value)) && Number(value) >= 0),
      'Enter a whole number of days, 0 or more',
    ),
  displayOrder: z
    .string()
    .trim()
    .refine((value) => Number.isInteger(Number(value)), 'Enter a whole number'),
})

export type PlanFormValues = z.infer<typeof planFormSchema>

export const EMPTY_PLAN_FORM_VALUES: PlanFormValues = {
  name: '',
  slug: '',
  description: '',
  monthlyPrice: '',
  yearlyPrice: '',
  currency: 'USD',
  trialDays: '',
  displayOrder: '0',
}

/** Converts validated form strings into the typed AdminPlanInput the service/RPC layer expects. */
export function planFormValuesToInput(values: PlanFormValues): AdminPlanInput {
  return {
    name: values.name,
    slug: values.slug,
    description: values.description === '' ? null : values.description,
    monthlyPrice: values.monthlyPrice === '' ? null : Number(values.monthlyPrice),
    yearlyPrice: values.yearlyPrice === '' ? null : Number(values.yearlyPrice),
    currency: values.currency,
    trialDays: values.trialDays === '' ? null : Number(values.trialDays),
    displayOrder: Number(values.displayOrder),
  }
}

/** Converts an existing AdminPlan into the string-based form shape, for editing. */
export function planToFormValues(plan: AdminPlan): PlanFormValues {
  return {
    name: plan.name,
    slug: plan.slug,
    description: plan.description ?? '',
    monthlyPrice: plan.monthlyPrice === null ? '' : String(plan.monthlyPrice),
    yearlyPrice: plan.yearlyPrice === null ? '' : String(plan.yearlyPrice),
    currency: 'USD',
    trialDays: plan.trialDays === null ? '' : String(plan.trialDays),
    displayOrder: String(plan.displayOrder),
  }
}
