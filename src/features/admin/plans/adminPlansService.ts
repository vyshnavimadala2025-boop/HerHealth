import { supabase } from '@/lib/supabaseClient'
import type { AdminFeature, AdminPlan, AdminPlanEntitlement, AdminPlanInput } from '@/features/admin/plans/types'

interface PlanListRpcRow {
  id: string
  name: string
  slug: string
  description: string | null
  monthly_price: number | null
  yearly_price: number | null
  currency: string
  trial_days: number | null
  display_order: number
  is_active: boolean
  entitlement_count: number
  created_at: string
  updated_at: string
}

function mapPlanListRow(row: PlanListRpcRow): AdminPlan {
  return {
    id: row.id,
    name: row.name,
    slug: row.slug,
    description: row.description,
    monthlyPrice: row.monthly_price,
    yearlyPrice: row.yearly_price,
    currency: row.currency,
    trialDays: row.trial_days,
    displayOrder: row.display_order,
    isActive: row.is_active,
    entitlementCount: row.entitlement_count,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  }
}

/** Calls public.admin_list_plans() — see supabase/migrations/0045_admin_plan_management.sql. Includes inactive plans. */
export async function listAdminPlans(): Promise<AdminPlan[]> {
  const { data, error } = await supabase.rpc('admin_list_plans')
  if (error) throw error
  return ((data ?? []) as PlanListRpcRow[]).map(mapPlanListRow)
}

interface CreatePlanRpcRow {
  id: string
  name: string
  slug: string
  description: string | null
  monthly_price: number | null
  yearly_price: number | null
  currency: string
  trial_days: number | null
  display_order: number
  is_active: boolean
  created_at: string
  updated_at: string
}

/** Everything admin_create_plan() returns except entitlement_count — a brand-new plan always has zero entitlements; the caller supplies that when merging into list state. */
export type CreatedAdminPlan = Omit<AdminPlan, 'entitlementCount'>

function mapCreatePlanRow(row: CreatePlanRpcRow): CreatedAdminPlan {
  return {
    id: row.id,
    name: row.name,
    slug: row.slug,
    description: row.description,
    monthlyPrice: row.monthly_price,
    yearlyPrice: row.yearly_price,
    currency: row.currency,
    trialDays: row.trial_days,
    displayOrder: row.display_order,
    isActive: row.is_active,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  }
}

/**
 * Calls public.admin_create_plan(). Client validation (see the create/edit
 * form) is for UX only — the RPC's own table constraints
 * (plans_slug_key/plans_slug_format_check/plans_name_check/
 * plans_currency_check/etc., 0045) are what actually reject invalid data;
 * this function does not duplicate that validation.
 */
export async function createAdminPlan(input: AdminPlanInput): Promise<CreatedAdminPlan> {
  const { data, error } = await supabase
    .rpc('admin_create_plan', {
      p_name: input.name,
      p_slug: input.slug,
      p_description: input.description,
      p_monthly_price: input.monthlyPrice,
      p_yearly_price: input.yearlyPrice,
      p_currency: input.currency,
      p_trial_days: input.trialDays,
      p_display_order: input.displayOrder,
    })
    .single<CreatePlanRpcRow>()
  if (error) throw error
  return mapCreatePlanRow(data)
}

interface UpdatePlanRpcRow {
  id: string
  name: string
  slug: string
  description: string | null
  monthly_price: number | null
  yearly_price: number | null
  currency: string
  trial_days: number | null
  display_order: number
  is_active: boolean
  updated_at: string
}

/** Everything admin_update_plan() returns — no entitlementCount (unaffected by this RPC) and no createdAt (never changes). */
export type UpdatedAdminPlan = Omit<AdminPlan, 'entitlementCount' | 'createdAt'>

function mapUpdatePlanRow(row: UpdatePlanRpcRow): UpdatedAdminPlan {
  return {
    id: row.id,
    name: row.name,
    slug: row.slug,
    description: row.description,
    monthlyPrice: row.monthly_price,
    yearlyPrice: row.yearly_price,
    currency: row.currency,
    trialDays: row.trial_days,
    displayOrder: row.display_order,
    isActive: row.is_active,
    updatedAt: row.updated_at,
  }
}

/** Calls public.admin_update_plan() — full-replace semantics for the plan-definition fields. Does not touch is_active or entitlements. */
export async function updateAdminPlan(planId: string, input: AdminPlanInput): Promise<UpdatedAdminPlan> {
  const { data, error } = await supabase
    .rpc('admin_update_plan', {
      p_plan_id: planId,
      p_name: input.name,
      p_slug: input.slug,
      p_description: input.description,
      p_monthly_price: input.monthlyPrice,
      p_yearly_price: input.yearlyPrice,
      p_currency: input.currency,
      p_trial_days: input.trialDays,
      p_display_order: input.displayOrder,
    })
    .single<UpdatePlanRpcRow>()
  if (error) throw error
  return mapUpdatePlanRow(data)
}

interface SetPlanActiveRpcRow {
  id: string
  is_active: boolean
  updated_at: string
}

/** Calls public.admin_set_plan_active(). Touches only is_active — never subscriptions (see 0045's Part 2d comment for the known entitlement-resolution interaction this can cause for existing subscribers). */
export async function setAdminPlanActive(planId: string, isActive: boolean): Promise<Pick<AdminPlan, 'id' | 'isActive' | 'updatedAt'>> {
  const { data, error } = await supabase
    .rpc('admin_set_plan_active', { p_plan_id: planId, p_is_active: isActive })
    .single<SetPlanActiveRpcRow>()
  if (error) throw error
  return { id: data.id, isActive: data.is_active, updatedAt: data.updated_at }
}

interface FeatureCatalogRow {
  id: string
  key: string
  name: string
  description: string | null
  category: string | null
  is_active: boolean
}

/**
 * Reads public.feature_catalog directly — no RPC needed. That table
 * already has a blanket `select to authenticated using (true)` policy
 * (0043_subscriptions_plan_model.sql), the same read access every
 * authenticated user already has; this is not an admin-privileged read.
 */
export async function listAdminFeatures(): Promise<AdminFeature[]> {
  const { data, error } = await supabase
    .from('feature_catalog')
    .select('id, key, name, description, category, is_active')
    .order('key')
  if (error) throw new Error('Unable to load features. Please try again.')
  return ((data ?? []) as FeatureCatalogRow[]).map((row) => ({
    id: row.id,
    key: row.key,
    name: row.name,
    description: row.description,
    category: row.category,
    isActive: row.is_active,
  }))
}

interface EntitlementRpcRow {
  id: string
  plan_id: string
  feature_id: string
  enabled: boolean
  limit_value: number | null
  updated_at: string
}

/** Calls public.admin_upsert_plan_entitlement() — insert-or-update against plan_entitlements' existing unique (plan_id, feature_id) constraint. */
export async function upsertAdminPlanEntitlement(
  planId: string,
  featureId: string,
  enabled: boolean,
  limitValue: number | null,
): Promise<AdminPlanEntitlement> {
  const { data, error } = await supabase
    .rpc('admin_upsert_plan_entitlement', {
      p_plan_id: planId,
      p_feature_id: featureId,
      p_enabled: enabled,
      p_limit_value: limitValue,
    })
    .single<EntitlementRpcRow>()
  if (error) throw error
  return {
    id: data.id,
    planId: data.plan_id,
    featureId: data.feature_id,
    enabled: data.enabled,
    limitValue: data.limit_value,
    updatedAt: data.updated_at,
  }
}

interface PlanEntitlementRow {
  id: string
  plan_id: string
  feature_id: string
  enabled: boolean
  limit_value: number | null
  updated_at: string
}

/**
 * Reads a single plan's entitlement rows directly (same read-access
 * reasoning as listAdminFeatures — plan_entitlements already has a
 * blanket authenticated-select policy, 0043). Used by the entitlement
 * editor to show current state before an admin changes it.
 */
export async function listAdminPlanEntitlements(planId: string): Promise<AdminPlanEntitlement[]> {
  const { data, error } = await supabase
    .from('plan_entitlements')
    .select('id, plan_id, feature_id, enabled, limit_value, updated_at')
    .eq('plan_id', planId)
  if (error) throw new Error('Unable to load entitlements. Please try again.')
  return ((data ?? []) as PlanEntitlementRow[]).map((row) => ({
    id: row.id,
    planId: row.plan_id,
    featureId: row.feature_id,
    enabled: row.enabled,
    limitValue: row.limit_value,
    updatedAt: row.updated_at,
  }))
}
