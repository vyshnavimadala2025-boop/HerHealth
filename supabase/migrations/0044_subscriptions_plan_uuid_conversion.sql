-- SIRILA — Subscription system Stage 2: seed the plan catalog and convert
-- subscriptions.plan_id from legacy text to a real uuid FK against plans(id).
-- Run this manually in the Supabase SQL Editor for your project.
-- This repo does not run migrations automatically and never uses the service-role key.
--
-- ARCHITECTURAL DECISION (Option B, reviewed and approved before this
-- migration was written): the DATABASE moves to a uuid-backed plan model,
-- but the APPLICATION's PlanId type stays exactly 'free' | 'premium' —
-- unchanged, not widened, not converted to uuid. The mapping between the
-- two happens in exactly one place: subscriptionService.ts's mapRow()/
-- resolvePlanId() (see that file's own comments for the frontend half of
-- this decision). This migration is the database half.
--
-- SCOPE: seeds plans/feature_catalog/plan_entitlements with today's exact
-- Free/Premium values (transcribed from subscriptionPlans.ts and
-- entitlements.ts — the values themselves are not invented here, see each
-- INSERT below for the source), backfills subscriptions.plan_uuid (added
-- in Stage 1, 0043_subscriptions_plan_model.sql) from the legacy
-- subscriptions.plan_id text column via plans.slug, verifies the backfill
-- with hard assertions, and only then performs the irreversible column
-- conversion (drop the text plan_id, rename plan_uuid to plan_id, enforce
-- NOT NULL, re-point the foreign key at a RESTRICT-on-delete constraint
-- appropriate for a now-mandatory, non-bridge column). Finally, Part 6
-- updates the existing new-user-signup provisioning function (via CREATE
-- OR REPLACE FUNCTION — 0042_subscriptions.sql, where that function was
-- originally defined, is NOT modified and remains byte-for-byte
-- unchanged) so it keeps working now that plan_id has no column default —
-- see Part 6's own comment for the full "why".
--
-- TRANSACTION SAFETY: unlike every other migration in this project, this
-- entire file is wrapped in one explicit BEGIN/COMMIT. Every other
-- migration here is purely additive (CREATE TABLE IF NOT EXISTS, ADD
-- COLUMN IF NOT EXISTS) where atomicity across statements doesn't matter —
-- each statement is independently safe. This migration is different: it
-- ends in an irreversible structural conversion (DROP COLUMN), so the seed,
-- backfill, and hard verification must all succeed or all roll back
-- together. If the verification block (Part 4 below) raises an exception,
-- Postgres rolls back the ENTIRE transaction — including the seed rows —
-- leaving the database exactly as it was before this script ran. Nothing
-- is silently coerced; failure is loud and total, by design (see Part 4).
--
-- IDEMPOTENCY NOTE (a real deviation from this project's usual "safe to
-- run more than once" convention, stated plainly rather than silently
-- glossed over): Parts 1-2 (seeding plans/feature_catalog/plan_entitlements)
-- ARE safe to run again later — every INSERT uses ON CONFLICT DO NOTHING
-- against Stage 1's unique constraints. Parts 3-5 (backfill, verification,
-- conversion) are NOT safe to run a second time after they succeed once —
-- subscriptions.plan_uuid will no longer exist as a separate column (it
-- will have been renamed to plan_id), so a second attempt fails immediately
-- and loudly with a "column does not exist" error rather than silently
-- doing anything to already-converted data. That failure mode is correct
-- and intentional for a one-time structural conversion — there is no
-- meaningful "run the same column rename twice" operation to make safe.

begin;

-- =====================================================================
-- PART 1 — seed public.plans
--
-- Values transcribed verbatim from src/features/subscription/
-- subscriptionPlans.ts's SUBSCRIPTION_PLANS array. Presentation-only
-- fields (tagline, ctaLabel, highlighted) are deliberately NOT copied —
-- see 0043's own header comment for why those stay frontend-only.
-- Idempotent via plans_slug_key (Stage 1, 0043) — running this INSERT
-- again after it has already succeeded is a no-op, not a duplicate.
-- =====================================================================

insert into public.plans (name, slug, description, monthly_price, yearly_price, currency, display_order)
values
  (
    'Free',
    'free',
    'Start with SIRILA''s core wellness experience — no cost, no time limit.',
    0,
    0,
    'USD',
    0
  ),
  (
    'Premium',
    'premium',
    'Unlock advanced insights, deeper personalization, and Interaction Intelligence.',
    9.99,
    89,
    'USD',
    1
  )
on conflict (slug) do nothing;

-- =====================================================================
-- PART 2 — seed public.feature_catalog and public.plan_entitlements
--
-- feature_catalog rows: the 8 FEATURE_* keys from
-- src/features/subscription/entitlements.ts, with `name` taken from that
-- file's FEATURE_LABELS map. No `description`/`category` values exist in
-- the TypeScript source for these — left null rather than invented, per
-- "do not infer missing values".
--
-- plan_entitlements rows: derived directly from each plan's `features[]`
-- array and `limits{}` map in subscriptionPlans.ts. A feature NOT present
-- in a plan's features[] array gets NO row here at all (not a row with
-- enabled=false) — absence-of-row is the correct, minimal translation of
-- "not in the array", matching today's actual semantics exactly rather
-- than inventing a new explicit-disable state that doesn't exist in the
-- source. limit_value is null for every entitlement except Free's ai_chat
-- (10, from subscriptionPlans.ts's limits.aiConversationsPerMonth) —
-- Premium's ai_chat has an empty limits{} object in the source, which
-- 0043's own design note defines as "no numeric cap" = null here.
-- Idempotent via feature_catalog_key_key and
-- plan_entitlements_plan_feature_key (both Stage 1, 0043).
-- =====================================================================

insert into public.feature_catalog (key, name)
values
  ('core_tracking', 'Core health tracking'),
  ('basic_insights', 'Basic wellness insights'),
  ('basic_personalization', 'Basic personalization'),
  ('ai_chat', 'SIRILA AI chat'),
  ('advanced_insights', 'Advanced AI insights'),
  ('personalized_insights', 'Deeper personalization'),
  ('interaction_intelligence', 'Interaction Intelligence'),
  ('advanced_reports', 'Advanced wellness reports')
on conflict (key) do nothing;

insert into public.plan_entitlements (plan_id, feature_id, enabled, limit_value)
select p.id, f.id, true, v.limit_value
from (
  values
    -- Free: subscriptionPlans.ts SUBSCRIPTION_PLANS[0].features + limits
    ('free', 'core_tracking', null::integer),
    ('free', 'basic_insights', null::integer),
    ('free', 'basic_personalization', null::integer),
    ('free', 'ai_chat', 10),
    -- Premium: subscriptionPlans.ts SUBSCRIPTION_PLANS[1].features (limits: {})
    ('premium', 'core_tracking', null::integer),
    ('premium', 'basic_insights', null::integer),
    ('premium', 'basic_personalization', null::integer),
    ('premium', 'ai_chat', null::integer),
    ('premium', 'advanced_insights', null::integer),
    ('premium', 'personalized_insights', null::integer),
    ('premium', 'interaction_intelligence', null::integer),
    ('premium', 'advanced_reports', null::integer)
) as v(plan_slug, feature_key, limit_value)
join public.plans p on p.slug = v.plan_slug
join public.feature_catalog f on f.key = v.feature_key
on conflict (plan_id, feature_id) do nothing;

-- =====================================================================
-- PART 3 — backfill subscriptions.plan_uuid from the legacy plan_id text
--
-- Mapping is subscriptions.plan_id -> plans.slug -> plans.id, exactly as
-- specified — no hardcoded UUIDs anywhere in this file; every id referenced
-- below is looked up by the stable slug/key seeded in Parts 1-2. Only
-- touches rows where plan_uuid is still null, so this is itself safe to
-- re-run within a retried transaction (e.g. if Part 4 raises and this
-- whole script is corrected and re-run from scratch).
-- =====================================================================

update public.subscriptions s
set plan_uuid = p.id
from public.plans p
where p.slug = s.plan_id
  and s.plan_uuid is null;

-- =====================================================================
-- PART 4 — hard safety verification (ABORTS THE ENTIRE TRANSACTION ON
-- ANY FAILURE, per the header note above)
--
-- Every check below is a real assertion against the live data, not a
-- structural/textual check — this is the one place in this migration
-- where "did the backfill actually work" gets proven, not assumed.
-- =====================================================================

do $$
declare
  v_total_before integer;
  v_free_before integer;
  v_premium_before integer;
  v_unmapped_plan_id integer;
  v_null_plan_uuid integer;
  v_free_plan_id uuid;
  v_premium_plan_id uuid;
  v_free_after integer;
  v_premium_after integer;
  v_total_after integer;
begin
  select count(*) into v_total_before from public.subscriptions;
  select count(*) into v_free_before from public.subscriptions where plan_id = 'free';
  select count(*) into v_premium_before from public.subscriptions where plan_id = 'premium';

  -- No legacy plan_id value exists that isn't a seeded plan slug. In
  -- practice this can never fire today (0042's own check constraint
  -- already restricts plan_id to exactly 'free'/'premium', and Part 1
  -- just seeded both slugs) — asserted anyway, explicitly, rather than
  -- assumed, per "do not silently coerce unexpected values".
  select count(*) into v_unmapped_plan_id
  from public.subscriptions
  where plan_id not in (select slug from public.plans);

  if v_unmapped_plan_id > 0 then
    raise exception 'Stage 2 conversion aborted: % subscriptions row(s) have a plan_id not present in plans.slug — nothing was changed', v_unmapped_plan_id;
  end if;

  -- Every row must have a non-null plan_uuid after Part 3's backfill.
  select count(*) into v_null_plan_uuid from public.subscriptions where plan_uuid is null;

  if v_null_plan_uuid > 0 then
    raise exception 'Stage 2 conversion aborted: % subscriptions row(s) still have a null plan_uuid after backfill — nothing was changed', v_null_plan_uuid;
  end if;

  select id into v_free_plan_id from public.plans where slug = 'free';
  select id into v_premium_plan_id from public.plans where slug = 'premium';

  if v_free_plan_id is null or v_premium_plan_id is null then
    raise exception 'Stage 2 conversion aborted: free/premium plan seed rows are missing — nothing was changed';
  end if;

  select count(*) into v_free_after from public.subscriptions where plan_uuid = v_free_plan_id;
  select count(*) into v_premium_after from public.subscriptions where plan_uuid = v_premium_plan_id;
  select count(*) into v_total_after from public.subscriptions;

  -- Free must map to exactly one plan, Premium to exactly one plan — the
  -- backfill join must not have fanned out or dropped rows.
  if v_free_after <> v_free_before then
    raise exception 'Stage 2 conversion aborted: free subscription count changed during backfill (before=%, after=%) — nothing was changed', v_free_before, v_free_after;
  end if;

  if v_premium_after <> v_premium_before then
    raise exception 'Stage 2 conversion aborted: premium subscription count changed during backfill (before=%, after=%) — nothing was changed', v_premium_before, v_premium_after;
  end if;

  if v_total_after <> v_total_before then
    raise exception 'Stage 2 conversion aborted: total subscription count changed during backfill (before=%, after=%) — nothing was changed', v_total_before, v_total_after;
  end if;

  raise notice 'Stage 2 verification passed: % total subscriptions (% free, % premium), 0 unmapped plan_id, 0 null plan_uuid — proceeding to conversion', v_total_before, v_free_before, v_premium_before;
end $$;

-- =====================================================================
-- PART 5 — final conversion (only reached if Part 4 did not raise)
-- =====================================================================

-- 1. Drop the legacy text column. Its own check constraint
--    (subscriptions_plan_id_check, from 0042) is dropped automatically by
--    Postgres along with the column — no separate DROP CONSTRAINT needed.
alter table public.subscriptions drop column plan_id;

-- 2. Rename the Stage 1 bridge column into its place. The foreign key
--    added on plan_uuid in 0043 (ON DELETE SET NULL, appropriate for a
--    nullable bridge) carries over under its old auto-generated name —
--    replaced below with a properly named RESTRICT constraint appropriate
--    for what is now a mandatory, non-bridge column.
alter table public.subscriptions rename column plan_uuid to plan_id;

-- 3. Enforce NOT NULL now that Part 4 proved every row is populated.
alter table public.subscriptions alter column plan_id set not null;

-- 4. Replace the old bridge-era foreign key (ON DELETE SET NULL — which
--    cannot coexist with the NOT NULL just added: SET NULL would itself
--    raise a not-null violation the moment a referenced plan was ever
--    deleted) with one written for the final, mandatory column: ON DELETE
--    RESTRICT, so a plan with active subscribers cannot be deleted out
--    from under them. Looked up dynamically via pg_constraint rather than
--    a guessed/hardcoded constraint name, since Postgres does not rename a
--    constraint to match a column rename.
do $$
declare
  v_constraint_name text;
begin
  select conname into v_constraint_name
  from pg_constraint
  where conrelid = 'public.subscriptions'::regclass
    and confrelid = 'public.plans'::regclass
    and contype = 'f';

  if v_constraint_name is not null then
    execute format('alter table public.subscriptions drop constraint %I', v_constraint_name);
  end if;
end $$;

alter table public.subscriptions
  add constraint subscriptions_plan_id_fkey
  foreign key (plan_id) references public.plans (id) on delete restrict;

-- 5. Index the FK's referencing side — Postgres does not create one
--    automatically (same note as plan_entitlements in 0043), and
--    "which subscriptions are on plan X" is an expected query shape for
--    later admin/reporting work.
create index if not exists subscriptions_plan_id_idx
  on public.subscriptions (plan_id);

comment on column public.subscriptions.plan_id is
  'Foreign key to plans(id) — converted from legacy text (''free''/'
  '''premium'') to uuid in Stage 2 (0044_subscriptions_plan_uuid_'
  'conversion.sql). ON DELETE RESTRICT: a plan with active subscribers '
  'cannot be deleted. The application-level PlanId type remains exactly '
  '''free'' | ''premium'' (Option B, decided before this migration was '
  'written) — subscriptionService.ts resolves this uuid to/from that slug '
  'via a join with plans.slug, so no frontend call site needed to change.';

-- =====================================================================
-- PART 6 — fix new-user subscription provisioning for the now-uuid
-- plan_id (signup safety fix, reviewed and approved as "Option B")
--
-- public.handle_new_user_subscription() (defined in 0042_subscriptions.sql,
-- NOT modified there — 0042 remains byte-for-byte unchanged; this is a
-- CREATE OR REPLACE FUNCTION issued from THIS migration, which is how
-- Postgres functions are versioned across migrations in this project) had
-- always relied on plan_id's column DEFAULT ('free') to populate the new
-- row, since its INSERT only ever specified user_id. After Part 5 above,
-- plan_id is a uuid NOT NULL column with NO default at all (0043 added
-- plan_uuid with no default; Part 5 never added one either) — so left
-- unchanged, this function would start inserting NULL into a NOT NULL
-- column on the very next signup after this migration runs, failing every
-- new signup. This part fixes that by having the function explicitly
-- resolve and insert the Free plan's real uuid, rather than depending on
-- a default that no longer exists.
--
-- The trigger itself (on_auth_user_created_subscription) is NOT
-- redefined here — CREATE OR REPLACE FUNCTION updates the function body
-- in place under the same name/signature, and the existing trigger
-- already dispatches to this function by name, so it picks up the new
-- behavior automatically on its next firing. Nothing about the trigger's
-- name, timing (AFTER INSERT), or table (auth.users) changes.
--
-- Fails loudly, never silently: if public.plans has no 'free' row (which
-- Part 1 above guarantees within this same transaction, but this function
-- will keep running long after this migration completes, so it re-checks
-- for itself every time it fires) the function RAISEs rather than
-- inserting a subscription with a null/invalid plan_id — a broken signup
-- is safer than a subscription record that doesn't actually reference a
-- real plan.
create or replace function public.handle_new_user_subscription()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_free_plan_id uuid;
begin
  select id into v_free_plan_id from public.plans where slug = 'free';

  if v_free_plan_id is null then
    raise exception 'handle_new_user_subscription: no plan with slug ''free'' exists in public.plans — cannot provision a default subscription for user %', new.id;
  end if;

  insert into public.subscriptions (user_id, plan_id)
  values (new.id, v_free_plan_id)
  on conflict (user_id) do nothing;

  return new;
end;
$$;

comment on function public.handle_new_user_subscription() is
  'Auto-provisions a default subscription row for every new auth.users '
  'insert (see on_auth_user_created_subscription, unchanged, still '
  'defined in 0042_subscriptions.sql). Updated in Stage 2 '
  '(0044_subscriptions_plan_uuid_conversion.sql, Part 6) to explicitly '
  'resolve and insert the Free plan''s uuid by slug, since plan_id no '
  'longer has a column default after the text -> uuid conversion earlier '
  'in this migration. Raises (never silently inserts a null/invalid '
  'plan_id) if no ''free'' plan row exists. security definer + a pinned '
  'search_path, on conflict (user_id) do nothing, and the return new at '
  'the end are all unchanged from the original 0042 definition.';

commit;
