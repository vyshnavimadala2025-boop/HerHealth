import type { PlanRecord } from '@/features/subscription/plansService'
import type { PlanId } from '@/features/subscription/types'

/**
 * Stage 3: this file no longer holds plan business data (price, currency,
 * features, limits — see plansService.ts, backed by public.plans /
 * public.plan_entitlements / public.feature_catalog, 0043/0044) or any
 * lookup function over it (getPlan/planHasFeature/getPlanLimit are
 * removed — there is no module-level array left to search; consumers now
 * get a fetched PlanRecord[] from usePlans() and use plain array methods
 * against it).
 *
 * What remains here, deliberately: PRESENTATION-ONLY marketing copy
 * (tagline, ctaLabel, highlighted) that has no database column by design
 * (see 0043_subscriptions_plan_model.sql's header comment) and is not
 * meant to move there merely to eliminate every hardcoded value. This is
 * the frontend half of that split; mergePlanPresentation() below is where
 * a fetched PlanRecord and this file's copy are combined into the full
 * shape the UI renders.
 */

export interface SubscriptionPlan extends PlanRecord {
  tagline: string
  ctaLabel: string
  highlighted: boolean
}

interface PlanPresentation {
  tagline: string
  ctaLabel: string
  highlighted: boolean
}

/**
 * Marketing copy per plan slug — the values themselves are unchanged from
 * what SUBSCRIPTION_PLANS used to hardcode alongside the business fields
 * that have since moved to the database.
 */
const PLAN_PRESENTATION: Record<PlanId, PlanPresentation> = {
  free: {
    tagline: 'Essential wellness',
    ctaLabel: 'Continue Free',
    highlighted: false,
  },
  premium: {
    tagline: 'Deeper SIRILA intelligence',
    ctaLabel: 'Start Premium',
    highlighted: true,
  },
}

/**
 * Combines a database-fetched PlanRecord with this file's presentation
 * copy, keyed by the record's own slug. A slug with no presentation entry
 * (a future plan added via SQL/admin tooling before this map is updated)
 * falls back to plain, functional-but-unstyled copy rather than throwing —
 * the pricing page should never hard-crash over missing marketing text.
 */
export function mergePlanPresentation(plan: PlanRecord): SubscriptionPlan {
  const presentation = PLAN_PRESENTATION[plan.slug] ?? {
    tagline: plan.name,
    ctaLabel: `Choose ${plan.name}`,
    highlighted: false,
  }
  return { ...plan, ...presentation }
}
