-- SIRILA — Subscription system Stage 1: configurable plan/entitlement model
-- Run this manually in the Supabase SQL Editor for your project.
-- This repo does not run migrations automatically and never uses the service-role key.
--
-- SCOPE (Stage 1 of a multi-stage rollout, see the implementation plan this
-- migration was reviewed against): purely additive. This migration:
--   1. Creates public.plans           — a DB-driven plan/pricing catalog,
--                                        replacing what is hardcoded today
--                                        in src/features/subscription/
--                                        subscriptionPlans.ts.
--   2. Creates public.feature_catalog — a stable catalog of feature keys,
--                                        replacing what is hardcoded today
--                                        in src/features/subscription/
--                                        entitlements.ts.
--   3. Creates public.plan_entitlements — the many-to-many link between the
--                                          two above.
--   4. Creates public.subscription_events — an immutable audit/event log,
--                                            unused until a real payment
--                                            provider exists.
--   5. Adds four NULLABLE columns to the existing public.subscriptions
--      table (0042_subscriptions.sql), needed by the plan model but not
--      populated by anything yet.
--
-- Deliberately NOT done here (later stages): no data is seeded into plans/
-- feature_catalog/plan_entitlements; public.subscriptions.plan_id is NOT
-- converted from text to a uuid FK (still 'free'/'premium' text, exactly as
-- 0042 left it); no existing subscriptions row is read, written, or
-- backfilled; no frontend file changes; no Edge Function; no service-role
-- usage; no payment-provider code of any kind. The application's current
-- behavior is entirely unchanged by this migration — every new table is
-- unreferenced by any existing query today.
--
-- Safe to run more than once: `if not exists` / `drop ... if exists` guards
-- throughout, consistent with every other migration in this project.

-- 1. plans ------------------------------------------------------------
--
-- One row per plan (e.g. Free, Premium), mirroring the shape already
-- established by subscriptionPlans.ts's SubscriptionPlan interface —
-- NOT split into separate monthly/yearly rows. This matters because
-- public.subscriptions already has its own independent `billing_interval`
-- column (0042): a subscriber picks a plan AND separately picks an
-- interval, so a plan needs both a monthly_price and a yearly_price (either
-- may be null — "not applicable at that interval", matching the TS side's
-- `number | null` exactly), not a single price tied to one interval.
--
-- Deliberately excludes presentation-only fields that exist in
-- subscriptionPlans.ts today (tagline, ctaLabel, highlighted) — those are
-- marketing/UI copy, not plan/pricing facts, and keeping them out of the
-- schema for now follows the "do not invent unnecessary fields" scope for
-- this stage. They can be added in a later, deliberate migration if a
-- future DB-driven pricing page genuinely needs to configure them without a
-- deploy; today nothing reads this table at all, so there is no cost to
-- deferring.

create table if not exists public.plans (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  slug text not null,
  description text,
  monthly_price numeric(10, 2),
  yearly_price numeric(10, 2),
  currency text not null default 'USD',
  is_active boolean not null default true,
  display_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint plans_slug_key unique (slug),
  constraint plans_slug_format_check check (slug ~ '^[a-z0-9_-]+$'),
  constraint plans_monthly_price_check check (monthly_price is null or monthly_price >= 0),
  constraint plans_yearly_price_check check (yearly_price is null or yearly_price >= 0)
);

alter table public.plans enable row level security;

-- Plan/pricing data is product configuration, not per-user private data —
-- no row is any more sensitive than any other, so a blanket read policy
-- (rather than an auth.uid()-scoped one) is correct here, the same way
-- subscriptionPlans.ts today exports its plan list to every authenticated
-- user identically. Scoped to `authenticated` only (not `anon`) because the
-- one place this will eventually be read — SubscriptionPage.tsx — sits
-- behind ProtectedRoute today; widening to anon for a future public
-- pricing page is a deliberate future decision, not made here.
--
-- No INSERT/UPDATE/DELETE policy exists for any client role, for any
-- operation — matching the write-lockdown pattern already established by
-- public.admin_roles (0019_admin_roles.sql): with RLS enabled and zero
-- write policies, every write from `anon` or `authenticated` is denied by
-- default. The only way to write to this table today is the Supabase SQL
-- Editor; a future admin RPC (Stage 5, not this migration) is the only
-- planned path beyond that — no service-role key is used or required here.
drop policy if exists "Authenticated users can read plans" on public.plans;
create policy "Authenticated users can read plans"
  on public.plans for select
  to authenticated
  using (true);

drop trigger if exists plans_set_updated_at on public.plans;
create trigger plans_set_updated_at
  before update on public.plans
  for each row
  execute function public.set_profiles_updated_at();

comment on table public.plans is
  'Subscription plan catalog (e.g. Free, Premium). Stage 1 of the '
  'subscription rollout: created and RLS-protected here, but not yet read '
  'or written by any application code — subscriptionPlans.ts remains the '
  'live source of plan data until a later stage switches the frontend '
  'over. No seed data is inserted by this migration.';

-- 2. feature_catalog ----------------------------------------------------
--
-- Stable catalog of feature identifiers, replacing the hardcoded FEATURE_*
-- constants in entitlements.ts as the eventual source of truth. `key` is
-- the stable identifier application code will depend on (matching the
-- existing FeatureId string values, e.g. 'advanced_insights') — `name`/
-- `description` are admin-facing catalog metadata, not the user-facing
-- FEATURE_LABELS copy (which stays a frontend concern; this is not a
-- second copy of UI text, it's what an admin sees when managing plans).

create table if not exists public.feature_catalog (
  id uuid primary key default gen_random_uuid(),
  key text not null,
  name text not null,
  description text,
  category text,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint feature_catalog_key_key unique (key),
  constraint feature_catalog_key_format_check check (key ~ '^[a-z0-9_]+$')
);

alter table public.feature_catalog enable row level security;

-- Same reasoning as public.plans above: product configuration, not private
-- user data, so a blanket authenticated-read policy is correct; zero write
-- policies for any client role.
drop policy if exists "Authenticated users can read feature catalog" on public.feature_catalog;
create policy "Authenticated users can read feature catalog"
  on public.feature_catalog for select
  to authenticated
  using (true);

drop trigger if exists feature_catalog_set_updated_at on public.feature_catalog;
create trigger feature_catalog_set_updated_at
  before update on public.feature_catalog
  for each row
  execute function public.set_profiles_updated_at();

comment on table public.feature_catalog is
  'Stable catalog of feature identifiers that plan_entitlements can grant. '
  'Stage 1: created and RLS-protected here, not yet populated or read by '
  'any application code — entitlements.ts''s FEATURE_* constants remain '
  'the live source of feature identifiers until a later stage. No seed '
  'data is inserted by this migration.';

-- 3. plan_entitlements ----------------------------------------------------
--
-- Many-to-many link between plans and feature_catalog. Two independent
-- pieces of "what a plan grants" exist today in subscriptionPlans.ts:
-- a boolean features[] array, and a separately-keyed numeric limits{} map
-- (e.g. aiConversationsPerMonth) that is NOT keyed by FeatureId at all —
-- today they are two unrelated namespaces. This table unifies both into one
-- shape: `enabled` captures boolean membership (today's features[] array),
-- and `limit_value` captures an optional numeric cap on that same grant
-- (today's limits{} map) — null limit_value means "no numeric cap" (an
-- unconditional grant if enabled), matching how an absent key in today's
-- limits{} map already means "unlimited". This is a deliberate, minimal
-- consolidation, not a new invented concept — a "limit" is naturally a
-- property of a specific feature grant, not a parallel system.

create table if not exists public.plan_entitlements (
  id uuid primary key default gen_random_uuid(),
  plan_id uuid not null references public.plans (id) on delete cascade,
  feature_id uuid not null references public.feature_catalog (id) on delete cascade,
  enabled boolean not null default true,
  limit_value integer,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint plan_entitlements_plan_feature_key unique (plan_id, feature_id),
  constraint plan_entitlements_limit_value_check check (limit_value is null or limit_value >= 0)
);

-- The unique constraint above already provides an index usable for lookups
-- filtered by plan_id alone (its leftmost column), so only feature_id needs
-- its own explicit index — Postgres does not automatically index the
-- referencING side of a foreign key (only the referencED side, via its
-- primary key), and "entitlement lookup by feature" is an expected query
-- shape (e.g. "which plans grant interaction_intelligence").
create index if not exists plan_entitlements_feature_id_idx
  on public.plan_entitlements (feature_id);

alter table public.plan_entitlements enable row level security;

-- Same reasoning as plans/feature_catalog: this is the product's
-- plan-configuration data (which plan grants which feature), not
-- per-user private data — every authenticated user's own entitlement
-- lookup ("what does my plan grant me") requires reading this table for
-- whatever plan they happen to be on, and there is no confidentiality
-- reason to hide one plan's entitlement rows from a user who is on a
-- different plan. Zero write policies for any client role.
drop policy if exists "Authenticated users can read plan entitlements" on public.plan_entitlements;
create policy "Authenticated users can read plan entitlements"
  on public.plan_entitlements for select
  to authenticated
  using (true);

drop trigger if exists plan_entitlements_set_updated_at on public.plan_entitlements;
create trigger plan_entitlements_set_updated_at
  before update on public.plan_entitlements
  for each row
  execute function public.set_profiles_updated_at();

comment on table public.plan_entitlements is
  'Many-to-many grant of a feature_catalog feature to a plan, with an '
  'optional numeric limit_value. Stage 1: created and RLS-protected here, '
  'not yet populated or read by any application code — '
  'subscriptionPlans.ts''s features[]/limits{} remain the live source '
  'until a later stage. No seed data is inserted by this migration.';

-- 4. subscription_events ----------------------------------------------------
--
-- Immutable audit/event log for the subscription lifecycle — unused until
-- a real payment provider exists (later stage), but created now so its
-- shape can be reviewed independently of any webhook code. References
-- public.subscriptions by user_id, not a "subscription_id", because
-- public.subscriptions (0042) has no separate `id` column — user_id IS its
-- primary key (one subscription row per user), so that is what a foreign
-- key here must actually reference.
--
-- ON DELETE RESTRICT, not CASCADE: every other foreign key in this
-- migration cascades, but an audit/billing trail is the one relationship
-- in this schema where "the parent row disappeared" must not silently take
-- the audit history with it. A future account-deletion flow that reaches a
-- user with recorded subscription_events will hit a foreign key violation
-- here and must explicitly decide what to do with that history first
-- (archive, anonymize, etc.) — this is a deliberate hard stop, not an
-- oversight, and is why this differs from plan_entitlements' cascade
-- (which links pure product config, not a record of what actually
-- happened).
--
-- No update/delete policy, no updated_at column, and no update trigger
-- exist for this table anywhere below — it is insert-only/append-only by
-- design, matching its "immutable audit log" purpose. `occurred_at` (when
-- the lifecycle event actually happened, per the provider) and
-- `created_at` (when this audit row was written) are intentionally
-- separate columns: a delayed webhook delivery can make these differ.

create table if not exists public.subscription_events (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.subscriptions (user_id) on delete restrict,
  event_type text not null,
  provider_event_id text,
  payload jsonb not null default '{}'::jsonb,
  occurred_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  constraint subscription_events_event_type_check check (char_length(btrim(event_type)) > 0),
  -- A plain `unique` constraint already allows multiple NULLs (Postgres
  -- treats NULLs as distinct from each other for uniqueness purposes) —
  -- so non-webhook-originated event rows (provider_event_id null) remain
  -- possible, while any real provider_event_id value can never collide.
  -- This constraint, once a webhook exists, IS the idempotency mechanism:
  -- a duplicate delivery's insert fails instead of double-applying state.
  constraint subscription_events_provider_event_id_key unique (provider_event_id)
);

create index if not exists subscription_events_user_id_created_at_idx
  on public.subscription_events (user_id, created_at desc);

alter table public.subscription_events enable row level security;

-- Deliberately fully locked — RLS enabled with ZERO policies for ANY
-- operation, for ANY client role, exactly the public.admin_roles pattern
-- (0019_admin_roles.sql): nobody, including the row's own user, can read
-- or write this table directly from the client today. This is more
-- conservative than a `select using (auth.uid() = user_id)` policy would
-- be, and deliberately so for Stage 1: this table will eventually hold raw
-- payment-provider webhook payloads (the `payload` jsonb column), and
-- until a later stage defines exactly which fields of that payload are
-- safe to show a user directly (a real product decision, not made here),
-- the conservative default is that nothing is exposed. A future
-- SECURITY DEFINER RPC (the same pattern as public.is_admin() /
-- public.admin_list_users()) is the intended path for any user-facing
-- billing-history UI, so it can curate exactly which fields are returned —
-- not a direct table policy. Writes will eventually come only from a
-- service-role webhook Edge Function (a later stage, not this migration),
-- which bypasses RLS entirely and therefore needs no policy here either.
comment on table public.subscription_events is
  'Immutable, append-only audit log of subscription lifecycle events. '
  'RLS is enabled with NO policies for any operation or role — see the '
  'comment above this table''s CREATE statement for why this is more '
  'conservative than owner-scoped SELECT, and deliberately so until a '
  'later stage defines a curated read path. Nothing writes to this table '
  'yet; no payment provider or webhook exists in this codebase as of '
  'Stage 1 of the subscription rollout.';

-- 5. public.subscriptions — additive nullable columns ----------------------
--
-- Five columns needed by the plan model (trial support, full billing-period
-- tracking, explicit cancellation timestamp, and the plan_uuid bridge below)
-- that 0042 did not include. All NULLABLE, no default beyond null, and no
-- existing row is touched — every existing subscription simply has these
-- as null, identical in meaning to "not applicable / not yet known", which
-- is correct: no existing subscription has ever had a real trial or a
-- service-tracked period start, so there is nothing true to backfill.
-- plan_id itself is NOT touched by this migration — it remains the exact
-- 'free'/'premium' text column 0042 created, still NOT NULL, still
-- default 'free', still the column every existing query reads.
--
-- plan_uuid is an intentionally temporary, additive-only bridge column for
-- the eventual plan_id text -> uuid conversion, not a second live source of
-- truth. Its lifecycle:
--   0042:    subscriptions.plan_id  text                              (unchanged)
--   0043:    subscriptions.plan_id  text                              (unchanged)
--            subscriptions.plan_uuid uuid null references plans(id)   (this column)
--   Stage 2: seed plans -> backfill plan_uuid from plan_id -> verify every
--            row mapped, zero nulls -> convert plan_id (drop the old text
--            column, rename plan_uuid to plan_id, make it not null, keep
--            the FK). None of those Stage 2 steps happen in this migration
--            — plan_uuid is null for every row today and nothing reads or
--            writes it yet.
--
-- ON DELETE SET NULL (not CASCADE, not RESTRICT): unlike
-- subscription_events' FK (see above), plan_uuid is a nullable, not-yet-
-- authoritative staging column — if a plan row were ever deleted while a
-- subscription's (unused, today-always-null) plan_uuid pointed at it, the
-- correct behavior is for that reference to clear, not to block the plan
-- deletion (RESTRICT) or, worse, delete the user's subscription (CASCADE
-- would be actively wrong here — a plan disappearing must never delete a
-- user's subscription record).

alter table public.subscriptions
  add column if not exists current_period_start timestamptz,
  add column if not exists trial_start timestamptz,
  add column if not exists trial_end timestamptz,
  add column if not exists cancelled_at timestamptz,
  add column if not exists plan_uuid uuid references public.plans (id) on delete set null;

comment on column public.subscriptions.plan_uuid is
  'TEMPORARY Stage-1 bridge column for the eventual plan_id text -> uuid '
  'conversion (see the comment block above this ALTER TABLE statement for '
  'the full lifecycle). Null for every row as of Stage 1 (0043) — nothing '
  'populates it yet. Stage 2 backfills it from the existing plan_id text '
  'column; only after every row is verified mapped does a later, separate, '
  'reviewed migration drop plan_id and rename this column over it. Until '
  'then, plan_id (text) remains the only column any application code '
  'should read.';

comment on column public.subscriptions.current_period_start is
  'Start of the current billing period. Added in Stage 1 of the '
  'subscription-plan-model rollout (0043); null for every row until a '
  'real payment provider populates it — no historical backfill exists to '
  'perform, since this was never tracked before this column existed.';

comment on column public.subscriptions.trial_start is
  'Start of a trial period, if any. Added in Stage 1 (0043); the '
  'existing `status` check constraint (0042) already allows a ''trial'' '
  'value, but nothing in the codebase sets it yet, so this is null for '
  'every existing row.';

comment on column public.subscriptions.trial_end is
  'End of a trial period, if any. See trial_start above for the same '
  'Stage 1 (0043) provenance note.';

comment on column public.subscriptions.cancelled_at is
  'Timestamp a cancellation was recorded, distinct from the existing '
  '`cancel_at_period_end` boolean (0042), which only says whether access '
  'ends at period close, not when the cancellation itself was requested. '
  'Added in Stage 1 (0043); null for every existing row.';
