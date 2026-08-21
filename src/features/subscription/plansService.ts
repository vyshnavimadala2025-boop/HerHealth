import { supabase } from '@/lib/supabaseClient'
import type { FeatureId } from '@/features/subscription/entitlements'
import type { PlanId } from '@/features/subscription/types'

/**
 * The database-backed half of a plan — every field here comes from
 * public.plans / public.plan_entitlements / public.feature_catalog
 * (0043/0044). Deliberately does NOT include presentation-only marketing
 * copy (tagline, ctaLabel, highlighted) — those have no database column by
 * design (see 0043_subscriptions_plan_model.sql's header comment) and stay
 * in subscriptionPlans.ts's PLAN_PRESENTATION map. mergePlanPresentation()
 * in that file combines the two into the full SubscriptionPlan shape the
 * UI actually renders.
 *
 * `uuid` vs `slug` is the same "Option B" split already established for
 * subscriptions.plan_id (see 0044's header comment): `uuid` is the real
 * database plans.id, needed only when writing (e.g. resolving which plan
 * to activate) — UI code should almost never read it directly. `slug` is
 * the stable, typed application identifier ('free' | 'premium') every
 * existing comparison site (`plan.id === 'free'`, `planId === 'premium'`)
 * already keys off of.
 */
export interface PlanRecord {
  uuid: string
  slug: PlanId
  name: string
  description: string | null
  monthlyPrice: number | null
  yearlyPrice: number | null
  currency: string
  displayOrder: number
  isActive: boolean
  /** Feature keys this plan grants (enabled=true rows only), each with its resolved catalog label. */
  features: { key: FeatureId; label: string }[]
  /** Per-feature numeric caps — a key absent here means "no cap" (unlimited), matching plan_entitlements.limit_value = null. */
  limits: Partial<Record<FeatureId, number>>
}

interface PlanRow {
  id: string
  slug: string
  name: string
  description: string | null
  monthly_price: number | null
  yearly_price: number | null
  currency: string
  display_order: number
  is_active: boolean
}

interface EntitlementRow {
  plan_id: string
  enabled: boolean
  limit_value: number | null
  // Array-shaped for the same reason SubscriptionRow.plans is in
  // subscriptionService.ts: this project's Supabase client has no
  // generated Database schema, so the select-string parser can't infer
  // to-one cardinality — it's a real to-one relation (one feature_catalog
  // row per entitlement) at the database level.
  feature_catalog: { key: string; name: string }[]
}

const PLAN_COLUMNS = 'id, slug, name, description, monthly_price, yearly_price, currency, display_order, is_active'
const ENTITLEMENT_COLUMNS = 'plan_id, enabled, limit_value, feature_catalog(key, name)'

/**
 * Fetches every active plan with its resolved entitlements, replacing the
 * old hardcoded SUBSCRIPTION_PLANS array as the business-data source. Two
 * queries run in parallel (plans, plan_entitlements) rather than one
 * nested select, because plan_entitlements needs to be grouped by plan_id
 * client-side regardless — this keeps each query simple and matches the
 * flat-select style already used throughout subscriptionService.ts.
 */
export async function getPlans(): Promise<PlanRecord[]> {
  const [plansResult, entitlementsResult] = await Promise.all([
    supabase.from('plans').select(PLAN_COLUMNS).eq('is_active', true).order('display_order'),
    supabase.from('plan_entitlements').select(ENTITLEMENT_COLUMNS).eq('enabled', true),
  ])

  if (plansResult.error || !plansResult.data) {
    throw new Error('Unable to load subscription plans. Please try again.')
  }
  if (entitlementsResult.error || !entitlementsResult.data) {
    throw new Error('Unable to load subscription plans. Please try again.')
  }

  const entitlementsByPlanId = new Map<string, EntitlementRow[]>()
  for (const row of entitlementsResult.data as EntitlementRow[]) {
    const existing = entitlementsByPlanId.get(row.plan_id) ?? []
    existing.push(row)
    entitlementsByPlanId.set(row.plan_id, existing)
  }

  return (plansResult.data as PlanRow[]).map((plan) => {
    const entitlements = entitlementsByPlanId.get(plan.id) ?? []
    const features: { key: FeatureId; label: string }[] = []
    const limits: Partial<Record<FeatureId, number>> = {}

    for (const entitlement of entitlements) {
      const feature = entitlement.feature_catalog[0]
      if (!feature) continue
      const featureId = feature.key as FeatureId
      features.push({ key: featureId, label: feature.name })
      if (entitlement.limit_value !== null) limits[featureId] = entitlement.limit_value
    }

    return {
      uuid: plan.id,
      slug: plan.slug as PlanId,
      name: plan.name,
      description: plan.description,
      monthlyPrice: plan.monthly_price,
      yearlyPrice: plan.yearly_price,
      currency: plan.currency,
      displayOrder: plan.display_order,
      isActive: plan.is_active,
      features,
      limits,
    }
  })
}
