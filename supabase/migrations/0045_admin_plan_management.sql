-- SIRILA — Stage 5: Admin Plan Management
-- Run this manually in the Supabase SQL Editor for your project.
-- This repo does not run migrations automatically and never uses the service-role key.
--
-- SCOPE: closes the one gap Stage 1-4 deliberately left open — public.plans/
-- public.feature_catalog/public.plan_entitlements have RLS enabled with
-- ZERO write policies for ANY role, including admins (confirmed by direct
-- inspection of 0043; this migration does not change that fact). This
-- migration adds exactly what an admin needs to manage plans: two small,
-- additive schema extensions (see Part 1) plus five admin-gated RPCs (Part
-- 2), following the exact pattern already established by
-- 0027_admin_feedback.sql's admin_update_feedback() — the ONE existing
-- admin-write precedent in this codebase: SECURITY DEFINER, public.is_admin()
-- checked first, EXECUTE explicitly revoked from anon and granted only to
-- authenticated, full-replace semantics for update RPCs, table-level CHECK
-- constraints doing the actual value validation rather than ad hoc RPC-body
-- logic. RLS itself is NOT modified — every write still goes exclusively
-- through these RPCs (bypassing RLS as the table owner), identical in
-- spirit to every other admin write path in this project.
--
-- admin_create_plan() is genuinely new territory: every prior admin RPC in
-- this codebase (0020/0022/0023/0024/0025/0026/0027) either reads or
-- updates an existing row — none of them INSERT a new one. Reviewed here
-- with that in mind, not assumed safe by analogy: it still checks
-- is_admin() before touching any input, and it relies on the same
-- pre-existing table constraints (unique slug, format/range checks) that
-- already protect the shape of the data — it does not invent a separate,
-- parallel validation path.
--
-- Two deliberate deviations from the Stage 5 audit's own recommendations,
-- flagged explicitly rather than silently applied:
--   1. No `billing_interval` column is added to plans, despite being
--      listed as a form field to validate. plans already models both
--      monthly_price and yearly_price simultaneously (0043) — a single
--      billing_interval column would contradict that design, not extend
--      it. The Monthly Price / Yearly Price fields ARE the billing-interval
--      configuration for a plan in this schema; leaving either null means
--      "not offered at that interval". This is the deliberate substitution,
--      not an omission.
--   2. `trial_days` IS added below, despite the audit recommending it be
--      deferred to payment integration. It was explicitly listed as a
--      required form field in the approved Stage 5 scope, and — like
--      subscriptions.trial_start/trial_end (0043) — it is pure, unused,
--      additive storage today: nothing reads or enforces it yet, matching
--      the same "add the column now, wire up real behavior later" pattern
--      already used throughout this schema. It is not "billing lifecycle
--      processing" (explicitly out of Stage 5 scope) — nothing in this
--      migration causes a trial to start, end, or affect access.
--
-- Preserves: all existing Stage 1-4 schema and RLS unchanged; no destructive
-- statement anywhere in this file; no data migration; no seed data.

-- =====================================================================
-- PART 1 — small additive schema extensions
-- =====================================================================

-- 1a. plans.trial_days — see the header note above for why this is added
-- despite the audit's original "defer" recommendation. Nullable, no
-- default: existing rows are simply "trial length unspecified", not "no
-- trial" — a real product decision about the current two plans' trial
-- policy is not made here.
alter table public.plans
  add column if not exists trial_days integer;

alter table public.plans drop constraint if exists plans_trial_days_check;
alter table public.plans add constraint plans_trial_days_check
  check (trial_days is null or trial_days >= 0);

comment on column public.plans.trial_days is
  'Trial length in days, admin-configurable (Stage 5). Nullable — null '
  'means unspecified, not "no trial". Purely additive storage: nothing in '
  'this codebase reads or acts on this value yet (no trial-start/expiry '
  'processing exists — that is explicitly out of Stage 5 scope). Mirrors '
  'how subscriptions.trial_start/trial_end (0043) were added the same way.';

-- 1b. Additional validation constraints on existing plans columns —
-- previously unconstrained beyond NOT NULL, now that a form (not just a
-- reviewed source-code seed) will write to these columns.
--
-- name: was `not null` only — an empty string satisfies NOT NULL but is
-- not a real plan name. Same reasoning as feedback_submissions'
-- description check (0027).
alter table public.plans drop constraint if exists plans_name_check;
alter table public.plans add constraint plans_name_check
  check (char_length(btrim(name)) > 0 and char_length(name) <= 100);

-- description: was unconstrained text. Capped as marketing copy shown in a
-- compact plan card, not a long-form field — same order of magnitude as
-- feedback_submissions.admin_notes' 2000-char cap, sized down for this
-- surface.
alter table public.plans drop constraint if exists plans_description_check;
alter table public.plans add constraint plans_description_check
  check (description is null or char_length(description) <= 500);

-- currency: was unconstrained text with a default of 'USD'. Restricted to
-- the only value ever actually used anywhere in this codebase (confirmed
-- by inspection of subscriptionPlans.ts's historical values and 0044's
-- seed data — both exclusively 'USD') rather than inventing a multi-
-- currency list that is not an informed product decision. Deliberately
-- the SAFEST direction for a CHECK constraint to be wrong in: widening it
-- later (to add a real second currency) is trivial and non-breaking;
-- guessing a currency list now that turns out wrong would not be.
alter table public.plans drop constraint if exists plans_currency_check;
alter table public.plans add constraint plans_currency_check
  check (currency = 'USD');

-- =====================================================================
-- PART 2 — admin RPCs
--
-- feature_catalog needs no new RPC: it already has a blanket
-- `select to authenticated using (true)` policy (0043) and is small,
-- static config data — the admin entitlement-editing UI can read it with
-- a plain client-side query, same as any other authenticated read.
-- =====================================================================

-- 2a. admin_list_plans — every plan, INCLUDING inactive ones (the public
-- pricing page's own query, unmodified by this migration, already filters
-- to is_active = true on the client side — this RPC is admin-only and
-- deliberately shows everything). Not paginated: unlike users/feedback,
-- the number of plans is expected to stay small (product catalog size,
-- not user-generated volume) — pagination here would be unnecessary
-- abstraction for data that does not need it today.
create or replace function public.admin_list_plans()
returns table (
  id uuid,
  name text,
  slug text,
  description text,
  monthly_price numeric,
  yearly_price numeric,
  currency text,
  trial_days integer,
  display_order integer,
  is_active boolean,
  entitlement_count bigint,
  created_at timestamptz,
  updated_at timestamptz
)
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  if not public.is_admin() then
    raise exception 'admin access required' using errcode = '42501';
  end if;

  return query
  select
    p.id,
    p.name,
    p.slug,
    p.description,
    p.monthly_price,
    p.yearly_price,
    p.currency,
    p.trial_days,
    p.display_order,
    p.is_active,
    count(pe.id) filter (where pe.enabled) as entitlement_count,
    p.created_at,
    p.updated_at
  from public.plans p
  left join public.plan_entitlements pe on pe.plan_id = p.id
  group by p.id
  order by p.display_order;
end;
$$;

revoke all on function public.admin_list_plans() from public;
revoke execute on function public.admin_list_plans() from anon;
grant execute on function public.admin_list_plans() to authenticated;

comment on function public.admin_list_plans() is
  'Admin-only plan list, including inactive plans. Checks public.is_admin() '
  'internally. entitlement_count counts only ENABLED plan_entitlements '
  'rows for that plan. Not paginated — plan catalogs are expected to stay '
  'small.';

-- 2b. admin_create_plan — the first admin-INSERT RPC in this codebase.
-- Relies entirely on the table's own constraints (plans_slug_key,
-- plans_slug_format_check, plans_name_check, plans_description_check,
-- plans_monthly_price_check, plans_yearly_price_check, plans_currency_check,
-- plans_trial_days_check — the last four new in Part 1 above) to reject
-- invalid input; does not duplicate that validation in the RPC body. A
-- duplicate slug raises Postgres' own unique_violation (23505) and
-- propagates to the caller unmodified, matching this project's existing
-- convention (admin_update_feedback does not catch/wrap constraint
-- violations either).
create or replace function public.admin_create_plan(
  p_name text,
  p_slug text,
  p_description text default null,
  p_monthly_price numeric default null,
  p_yearly_price numeric default null,
  p_currency text default 'USD',
  p_trial_days integer default null,
  p_display_order integer default 0,
  p_is_active boolean default true
)
returns table (
  id uuid,
  name text,
  slug text,
  description text,
  monthly_price numeric,
  yearly_price numeric,
  currency text,
  trial_days integer,
  display_order integer,
  is_active boolean,
  created_at timestamptz,
  updated_at timestamptz
)
language plpgsql
volatile
security definer
set search_path = public
as $$
begin
  if not public.is_admin() then
    raise exception 'admin access required' using errcode = '42501';
  end if;

  return query
  insert into public.plans (
    name, slug, description, monthly_price, yearly_price, currency, trial_days, display_order, is_active
  )
  values (
    p_name, p_slug, p_description, p_monthly_price, p_yearly_price, p_currency, p_trial_days, p_display_order, p_is_active
  )
  returning
    plans.id, plans.name, plans.slug, plans.description, plans.monthly_price, plans.yearly_price,
    plans.currency, plans.trial_days, plans.display_order, plans.is_active, plans.created_at, plans.updated_at;
end;
$$;

revoke all on function public.admin_create_plan(text, text, text, numeric, numeric, text, integer, integer, boolean) from public;
revoke execute on function public.admin_create_plan(text, text, text, numeric, numeric, text, integer, integer, boolean) from anon;
grant execute on function public.admin_create_plan(text, text, text, numeric, numeric, text, integer, integer, boolean) to authenticated;

comment on function public.admin_create_plan(text, text, text, numeric, numeric, text, integer, integer, boolean) is
  'Admin-only plan creation — the first admin-INSERT RPC in this codebase. '
  'Checks public.is_admin() before touching any input. Validation is '
  'entirely delegated to plans'' own CHECK/UNIQUE constraints — this '
  'function does not duplicate that logic. A duplicate slug or invalid '
  'value raises the underlying Postgres constraint error unmodified.';

-- 2c. admin_update_plan — full-replace semantics for the plan-definition
-- fields, matching admin_update_feedback's convention exactly. Does NOT
-- include is_active (kept as its own narrow, separately-audited action —
-- see admin_set_plan_active below) and does NOT allow changing which
-- feature entitlements a plan grants (that is plan_entitlements' concern,
-- via admin_upsert_plan_entitlement, not this function).
create or replace function public.admin_update_plan(
  p_plan_id uuid,
  p_name text,
  p_slug text,
  p_description text,
  p_monthly_price numeric,
  p_yearly_price numeric,
  p_currency text,
  p_trial_days integer,
  p_display_order integer
)
returns table (
  id uuid,
  name text,
  slug text,
  description text,
  monthly_price numeric,
  yearly_price numeric,
  currency text,
  trial_days integer,
  display_order integer,
  is_active boolean,
  updated_at timestamptz
)
language plpgsql
volatile
security definer
set search_path = public
as $$
begin
  if not public.is_admin() then
    raise exception 'admin access required' using errcode = '42501';
  end if;

  return query
  update public.plans
  set
    name = p_name,
    slug = p_slug,
    description = p_description,
    monthly_price = p_monthly_price,
    yearly_price = p_yearly_price,
    currency = p_currency,
    trial_days = p_trial_days,
    display_order = p_display_order
  where id = p_plan_id
  returning
    plans.id, plans.name, plans.slug, plans.description, plans.monthly_price, plans.yearly_price,
    plans.currency, plans.trial_days, plans.display_order, plans.is_active, plans.updated_at;
end;
$$;

revoke all on function public.admin_update_plan(uuid, text, text, text, numeric, numeric, text, integer, integer) from public;
revoke execute on function public.admin_update_plan(uuid, text, text, text, numeric, numeric, text, integer, integer) from anon;
grant execute on function public.admin_update_plan(uuid, text, text, text, numeric, numeric, text, integer, integer) to authenticated;

comment on function public.admin_update_plan(uuid, text, text, text, numeric, numeric, text, integer, integer) is
  'Admin-only plan update. Checks public.is_admin() before ever using '
  'p_plan_id. Full-replace semantics for the plan-definition fields, '
  'matching admin_update_feedback''s convention. Deliberately does not '
  'touch is_active (see admin_set_plan_active) or plan_entitlements (see '
  'admin_upsert_plan_entitlement) — each is its own narrow, auditable RPC.';

-- 2d. admin_set_plan_active — narrow, single-purpose activate/deactivate.
-- Touches ONLY plans.is_active. Does not touch public.subscriptions in
-- any way: subscriptions.plan_id references plans(id) ON DELETE RESTRICT
-- (0044) and this function performs no delete of any kind, so an existing
-- subscriber's row is entirely unaffected at the database level — their
-- plan_id, status, and billing fields remain exactly as they were.
--
-- IMPORTANT, flagged rather than silently handled: this does NOT
-- guarantee an existing subscriber keeps working ENTITLEMENT ACCESS.
-- src/features/subscription/plansService.ts's getPlans() (Stage 3,
-- unmodified by this migration or by Stage 5) filters to
-- `is_active = true` — deactivating a plan an existing user is actually
-- subscribed to would make useSubscription()'s plan lookup
-- (plans.find(p => p.slug === planId)) return undefined for that user,
-- and hasFeature()/getLimit() fall through to their "not found" defaults.
-- The subscription DATA is untouched; the subscriber's FUNCTIONAL access
-- would still degrade. This is a real interaction between this new admin
-- capability and existing, unmodified Stage 3 frontend code — reported
-- explicitly, not fixed here, since resolving it means touching
-- plansService.ts, which is out of this stage's approved file scope.
create or replace function public.admin_set_plan_active(
  p_plan_id uuid,
  p_is_active boolean
)
returns table (
  id uuid,
  is_active boolean,
  updated_at timestamptz
)
language plpgsql
volatile
security definer
set search_path = public
as $$
begin
  if not public.is_admin() then
    raise exception 'admin access required' using errcode = '42501';
  end if;

  return query
  update public.plans
  set is_active = p_is_active
  where id = p_plan_id
  returning plans.id, plans.is_active, plans.updated_at;
end;
$$;

revoke all on function public.admin_set_plan_active(uuid, boolean) from public;
revoke execute on function public.admin_set_plan_active(uuid, boolean) from anon;
grant execute on function public.admin_set_plan_active(uuid, boolean) to authenticated;

comment on function public.admin_set_plan_active(uuid, boolean) is
  'Admin-only plan activation/deactivation. Checks public.is_admin() '
  'before ever using p_plan_id. Touches ONLY plans.is_active — never '
  'touches public.subscriptions (plan_id references plans(id) ON DELETE '
  'RESTRICT; this function performs no delete). Does not modify, cancel, '
  'or otherwise touch any existing subscriber''s row. See this migration''s '
  'header/Part 2d comments for a known, unresolved interaction with '
  'plansService.ts''s active-only query affecting existing subscribers'' '
  'FUNCTIONAL entitlement access — flagged, not fixed, here.';

-- 2e. admin_upsert_plan_entitlement — the entitlement-configuration write
-- path. A genuine upsert against plan_entitlements' existing unique
-- constraint (plan_entitlements_plan_feature_key, 0043) as the ON
-- CONFLICT target — creates the grant if it doesn't exist, updates
-- enabled/limit_value if it does. No separate "remove" RPC: setting
-- enabled = false is functionally equivalent to removal for every
-- existing consumer, since plansService.ts's getPlans() (Stage 3,
-- unmodified) already filters plan_entitlements to `enabled = true` when
-- resolving a plan's granted features — an entitlement row with
-- enabled = false is already invisible to the rest of the application,
-- identical in effect to the row not existing.
create or replace function public.admin_upsert_plan_entitlement(
  p_plan_id uuid,
  p_feature_id uuid,
  p_enabled boolean,
  p_limit_value integer default null
)
returns table (
  id uuid,
  plan_id uuid,
  feature_id uuid,
  enabled boolean,
  limit_value integer,
  updated_at timestamptz
)
language plpgsql
volatile
security definer
set search_path = public
as $$
begin
  if not public.is_admin() then
    raise exception 'admin access required' using errcode = '42501';
  end if;

  return query
  insert into public.plan_entitlements (plan_id, feature_id, enabled, limit_value)
  values (p_plan_id, p_feature_id, p_enabled, p_limit_value)
  on conflict (plan_id, feature_id) do update
    set enabled = excluded.enabled,
        limit_value = excluded.limit_value
  returning
    plan_entitlements.id, plan_entitlements.plan_id, plan_entitlements.feature_id,
    plan_entitlements.enabled, plan_entitlements.limit_value, plan_entitlements.updated_at;
end;
$$;

revoke all on function public.admin_upsert_plan_entitlement(uuid, uuid, boolean, integer) from public;
revoke execute on function public.admin_upsert_plan_entitlement(uuid, uuid, boolean, integer) from anon;
grant execute on function public.admin_upsert_plan_entitlement(uuid, uuid, boolean, integer) to authenticated;

comment on function public.admin_upsert_plan_entitlement(uuid, uuid, boolean, integer) is
  'Admin-only plan-entitlement upsert. Checks public.is_admin() before '
  'ever using p_plan_id/p_feature_id. Insert-or-update against the '
  'existing plan_entitlements_plan_feature_key unique constraint (0043). '
  'A bogus plan_id/feature_id raises the underlying foreign_key_violation '
  'unmodified. No separate remove RPC: enabled = false already reads as '
  '"not granted" everywhere in the existing entitlement resolver '
  '(plansService.ts filters plan_entitlements to enabled = true).';
