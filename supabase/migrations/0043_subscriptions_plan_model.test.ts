import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

/**
 * Structural / source-scan tests for this migration — the same constraint
 * as every other migration test in this project (see 0042_subscriptions
 * .test.ts, 0041_interaction_intelligence.test.ts): there is no local
 * Postgres available in this environment (no Docker, no Supabase CLI stack,
 * no pg/pglite dependency in this repo), so the SQL body cannot actually be
 * executed and asserted against a running database here. What follows is
 * the most rigorous version of that constraint this repo's convention
 * allows: each CREATE TABLE block is isolated before assertions run against
 * it (so, e.g., a "plans has a unique slug constraint" assertion cannot
 * accidentally match text belonging to a different table), and every
 * assertion checks an actual SQL clause (column name + type, constraint
 * keyword + target columns, policy command + role), not just that some
 * word appears somewhere in the file.
 */

const source = readFileSync(new URL('./0043_subscriptions_plan_model.sql', import.meta.url), 'utf-8')

function tableBlock(tableName: string): string {
  const start = source.indexOf(`create table if not exists public.${tableName}`)
  if (start === -1) throw new Error(`could not find CREATE TABLE for ${tableName}`)
  const end = source.indexOf(';', start)
  return source.slice(start, end)
}

const plans = tableBlock('plans')
const featureCatalog = tableBlock('feature_catalog')
const planEntitlements = tableBlock('plan_entitlements')
const subscriptionEvents = tableBlock('subscription_events')

describe('0043_subscriptions_plan_model.sql — tables exist', () => {
  it('creates public.plans', () => {
    expect(source).toMatch(/create table if not exists public\.plans/)
  })

  it('creates public.feature_catalog', () => {
    expect(source).toMatch(/create table if not exists public\.feature_catalog/)
  })

  it('creates public.plan_entitlements', () => {
    expect(source).toMatch(/create table if not exists public\.plan_entitlements/)
  })

  it('creates public.subscription_events', () => {
    expect(source).toMatch(/create table if not exists public\.subscription_events/)
  })
})

describe('0043_subscriptions_plan_model.sql — public.plans', () => {
  it('has a uuid primary key with a default generator', () => {
    expect(plans).toMatch(/id uuid primary key default gen_random_uuid\(\)/)
  })

  it('has the required columns with sane types', () => {
    expect(plans).toMatch(/name text not null/)
    expect(plans).toMatch(/slug text not null/)
    expect(plans).toMatch(/description text/)
    expect(plans).toMatch(/monthly_price numeric\(10, ?2\)/)
    expect(plans).toMatch(/yearly_price numeric\(10, ?2\)/)
    expect(plans).toMatch(/currency text not null default 'USD'/)
    expect(plans).toMatch(/is_active boolean not null default true/)
    expect(plans).toMatch(/display_order integer not null default 0/)
    expect(plans).toMatch(/created_at timestamptz not null default now\(\)/)
    expect(plans).toMatch(/updated_at timestamptz not null default now\(\)/)
  })

  it('rejects duplicate slugs via a unique constraint', () => {
    expect(plans).toMatch(/constraint plans_slug_key unique \(slug\)/)
  })

  it('has no foreign keys (a plan does not reference anything)', () => {
    expect(plans).not.toMatch(/references/)
  })

  it('has RLS enabled', () => {
    expect(source).toMatch(/alter table public\.plans enable row level security/)
  })

  it('has exactly one policy: authenticated-only SELECT, using (true)', () => {
    const policyBlocks = source.match(/create policy "[^"]*"\s+on public\.plans[\s\S]*?(?=create policy|drop trigger|comment on|create table|$)/g) ?? []
    expect(policyBlocks.length).toBe(1)
    expect(policyBlocks[0]).toMatch(/for select/)
    expect(policyBlocks[0]).toMatch(/to authenticated/)
    expect(policyBlocks[0]).toMatch(/using \(true\)/)
  })

  it('has no insert/update/delete policy', () => {
    const region = source.slice(source.indexOf('create table if not exists public.plans'), source.indexOf('create table if not exists public.feature_catalog'))
    expect(region).not.toMatch(/for insert/)
    expect(region).not.toMatch(/for update/)
    expect(region).not.toMatch(/for delete/)
  })

  it('reuses the existing set_profiles_updated_at trigger function', () => {
    const region = source.slice(source.indexOf('create table if not exists public.plans'), source.indexOf('create table if not exists public.feature_catalog'))
    expect(region).toMatch(/execute function public\.set_profiles_updated_at\(\)/)
  })
})

describe('0043_subscriptions_plan_model.sql — public.feature_catalog', () => {
  it('has a uuid primary key with a default generator', () => {
    expect(featureCatalog).toMatch(/id uuid primary key default gen_random_uuid\(\)/)
  })

  it('has the required columns', () => {
    expect(featureCatalog).toMatch(/key text not null/)
    expect(featureCatalog).toMatch(/name text not null/)
    expect(featureCatalog).toMatch(/description text/)
    expect(featureCatalog).toMatch(/category text/)
    expect(featureCatalog).toMatch(/is_active boolean not null default true/)
  })

  it('rejects duplicate keys via a unique constraint', () => {
    expect(featureCatalog).toMatch(/constraint feature_catalog_key_key unique \(key\)/)
  })

  it('has RLS enabled', () => {
    expect(source).toMatch(/alter table public\.feature_catalog enable row level security/)
  })

  it('has exactly one policy: authenticated-only SELECT, using (true)', () => {
    const region = source.slice(source.indexOf('create table if not exists public.feature_catalog'), source.indexOf('create table if not exists public.plan_entitlements'))
    const policyBlocks = region.match(/create policy[\s\S]*?(?=drop trigger|comment on|$)/g) ?? []
    expect(policyBlocks.length).toBe(1)
    expect(policyBlocks[0]).toMatch(/for select/)
    expect(policyBlocks[0]).toMatch(/to authenticated/)
    expect(policyBlocks[0]).toMatch(/using \(true\)/)
  })
})

describe('0043_subscriptions_plan_model.sql — public.plan_entitlements', () => {
  it('has a uuid primary key with a default generator', () => {
    expect(planEntitlements).toMatch(/id uuid primary key default gen_random_uuid\(\)/)
  })

  it('has a foreign key to public.plans with cascade delete', () => {
    expect(planEntitlements).toMatch(/plan_id uuid not null references public\.plans \(id\) on delete cascade/)
  })

  it('has a foreign key to public.feature_catalog with cascade delete', () => {
    expect(planEntitlements).toMatch(/feature_id uuid not null references public\.feature_catalog \(id\) on delete cascade/)
  })

  it('has enabled/limit_value entitlement configuration columns', () => {
    expect(planEntitlements).toMatch(/enabled boolean not null default true/)
    expect(planEntitlements).toMatch(/limit_value integer/)
  })

  it('rejects duplicate plan/feature combinations via a unique constraint', () => {
    expect(planEntitlements).toMatch(/constraint plan_entitlements_plan_feature_key unique \(plan_id, feature_id\)/)
  })

  it('has an index supporting lookup by feature_id', () => {
    expect(source).toMatch(/create index if not exists plan_entitlements_feature_id_idx\s+on public\.plan_entitlements \(feature_id\)/)
  })

  it('has RLS enabled', () => {
    expect(source).toMatch(/alter table public\.plan_entitlements enable row level security/)
  })

  it('has exactly one policy: authenticated-only SELECT, using (true)', () => {
    const region = source.slice(source.indexOf('create table if not exists public.plan_entitlements'), source.indexOf('create table if not exists public.subscription_events'))
    const policyBlocks = region.match(/create policy[\s\S]*?(?=drop trigger|comment on|$)/g) ?? []
    expect(policyBlocks.length).toBe(1)
    expect(policyBlocks[0]).toMatch(/for select/)
    expect(policyBlocks[0]).toMatch(/to authenticated/)
    expect(policyBlocks[0]).toMatch(/using \(true\)/)
  })
})

describe('0043_subscriptions_plan_model.sql — public.subscription_events', () => {
  it('has a uuid primary key with a default generator', () => {
    expect(subscriptionEvents).toMatch(/id uuid primary key default gen_random_uuid\(\)/)
  })

  it('references public.subscriptions by user_id (subscriptions has no separate id column)', () => {
    expect(subscriptionEvents).toMatch(/user_id uuid not null references public\.subscriptions \(user_id\)/)
  })

  it('uses ON DELETE RESTRICT, not CASCADE, so a deleted subscription cannot silently erase its audit trail', () => {
    expect(subscriptionEvents).toMatch(/user_id uuid not null references public\.subscriptions \(user_id\) on delete restrict/)
    expect(subscriptionEvents).not.toMatch(/user_id uuid not null references public\.subscriptions \(user_id\) on delete cascade/)
  })

  it('has an event_type column with a non-empty check constraint', () => {
    expect(subscriptionEvents).toMatch(/event_type text not null/)
    expect(subscriptionEvents).toMatch(/constraint subscription_events_event_type_check check \(char_length\(btrim\(event_type\)\) > 0\)/)
  })

  it('has a jsonb payload column defaulting to an empty object', () => {
    expect(subscriptionEvents).toMatch(/payload jsonb not null default '\{\}'::jsonb/)
  })

  it('has both occurred_at and created_at as independent timestamps', () => {
    expect(subscriptionEvents).toMatch(/occurred_at timestamptz not null default now\(\)/)
    expect(subscriptionEvents).toMatch(/created_at timestamptz not null default now\(\)/)
  })

  it('rejects duplicate provider_event_id via a unique constraint (webhook idempotency)', () => {
    expect(subscriptionEvents).toMatch(/constraint subscription_events_provider_event_id_key unique \(provider_event_id\)/)
  })

  it('provider_event_id itself is nullable (non-webhook events do not require one)', () => {
    expect(subscriptionEvents).not.toMatch(/provider_event_id text not null/)
  })

  it('has an index supporting lookup by user_id ordered by recency', () => {
    expect(source).toMatch(/create index if not exists subscription_events_user_id_created_at_idx\s+on public\.subscription_events \(user_id, created_at desc\)/)
  })

  it('has RLS enabled', () => {
    expect(source).toMatch(/alter table public\.subscription_events enable row level security/)
  })

  it('has NO policies at all (fully locked, same pattern as admin_roles)', () => {
    const region = source.slice(source.indexOf('create table if not exists public.subscription_events'), source.length)
    expect(region).not.toMatch(/create policy/)
  })

  it('has no updated_at column and no update trigger (append-only/immutable)', () => {
    expect(subscriptionEvents).not.toMatch(/updated_at/)
    const region = source.slice(source.indexOf('create table if not exists public.subscription_events'), source.length)
    expect(region).not.toMatch(/subscription_events_set_updated_at/)
  })
})

describe('0043_subscriptions_plan_model.sql — public.subscriptions additive columns', () => {
  const alterBlock = source.slice(
    source.indexOf('alter table public.subscriptions\n  add column'),
    source.indexOf('comment on column public.subscriptions.current_period_start'),
  )

  it('adds exactly five new columns: four plain nullable timestamps plus the plan_uuid bridge', () => {
    expect(alterBlock).toMatch(/add column if not exists current_period_start timestamptz,/)
    expect(alterBlock).toMatch(/add column if not exists trial_start timestamptz,/)
    expect(alterBlock).toMatch(/add column if not exists trial_end timestamptz,/)
    expect(alterBlock).toMatch(/add column if not exists cancelled_at timestamptz,/)
    expect(alterBlock).toMatch(/add column if not exists plan_uuid uuid references public\.plans \(id\) on delete set null;/)
  })

  it('the four plain timestamp columns have no NOT NULL and no default', () => {
    const timestampColumns = alterBlock.match(/add column if not exists (current_period_start|trial_start|trial_end|cancelled_at) timestamptz,?/g) ?? []
    expect(timestampColumns.length).toBe(4)
    for (const col of timestampColumns) {
      expect(col).not.toMatch(/not null/)
      expect(col).not.toMatch(/default/)
    }
  })

  describe('plan_uuid bridge column', () => {
    it('exists as a uuid column', () => {
      expect(alterBlock).toMatch(/add column if not exists plan_uuid uuid/)
    })

    it('is nullable — no NOT NULL constraint', () => {
      expect(alterBlock).not.toMatch(/plan_uuid uuid.*not null/)
    })

    it('references public.plans(id)', () => {
      expect(alterBlock).toMatch(/plan_uuid uuid references public\.plans \(id\)/)
    })

    it('uses ON DELETE SET NULL (a plan disappearing must never cascade-delete or block-delete a subscription)', () => {
      expect(alterBlock).toMatch(/plan_uuid uuid references public\.plans \(id\) on delete set null/)
      expect(alterBlock).not.toMatch(/plan_uuid.*on delete cascade/)
      expect(alterBlock).not.toMatch(/plan_uuid.*on delete restrict/)
    })

    it('has no default value (every row starts null, matching "nothing backfilled yet")', () => {
      const plan_uuid_clause = alterBlock.match(/add column if not exists plan_uuid[^,;]*/)?.[0] ?? ''
      expect(plan_uuid_clause).not.toMatch(/default/)
    })
  })

  it('does not touch the existing plan_id column at all (no cast, no type change, no rename, no drop)', () => {
    expect(source).not.toMatch(/alter column plan_id/)
    expect(source).not.toMatch(/plan_id.*type uuid/)
    expect(source).not.toMatch(/rename column plan_id/)
    expect(source).not.toMatch(/drop column.*plan_id/)
    // plan_id is referenced only in prose (`--` comments and COMMENT ON
    // COLUMN documentation strings, both explaining it's untouched) — it
    // must never appear as the target of an add/alter/constraint clause.
    expect(source).not.toMatch(/add column if not exists plan_id/)
    expect(source).not.toMatch(/constraint \w*plan_id\w*/)
  })

  it('does not drop or rename any existing subscriptions column', () => {
    expect(source).not.toMatch(/alter table public\.subscriptions\s+drop column/)
    expect(source).not.toMatch(/alter table public\.subscriptions\s+rename column/)
  })

  it('never rewrites existing subscription rows (no UPDATE/DELETE against subscriptions)', () => {
    expect(source).not.toMatch(/update public\.subscriptions\s/)
    expect(source).not.toMatch(/delete from public\.subscriptions/)
  })

  it('does not modify subscriptions RLS policies', () => {
    expect(source).not.toMatch(/drop policy.*public\.subscriptions/)
    expect(source).not.toMatch(/create policy.*on public\.subscriptions/)
  })
})

describe('0043_subscriptions_plan_model.sql — no seed data', () => {
  it('contains no INSERT statements anywhere (Stage 1 is schema-only, no catalog/backfill data)', () => {
    expect(source).not.toMatch(/insert into/i)
  })
})

describe('0043_subscriptions_plan_model.sql — historical migrations untouched', () => {
  it('does not reference or modify 0041 (Interaction Intelligence) or 0042 (subscriptions) definitions', () => {
    expect(source).not.toMatch(/interaction_baseline/)
    expect(source).not.toMatch(/drop table.*subscriptions/)
    expect(source).not.toMatch(/on_auth_user_created_subscription/)
  })
})
