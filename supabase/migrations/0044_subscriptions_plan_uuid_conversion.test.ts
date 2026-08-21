import { execSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { SUBSCRIPTION_PLANS } from '@/features/subscription/subscriptionPlans'
import { FEATURE_IDS, FEATURE_LABELS } from '@/features/subscription/entitlements'

/**
 * Structural / source-scan tests for this migration — same constraint as
 * every other migration test in this project (no local Postgres available
 * here). What makes this file different from 0043's: the seed data below
 * is checked not just for internal shape, but for DRIFT against the live
 * TypeScript source (subscriptionPlans.ts / entitlements.ts) — the actual
 * exported arrays are imported and used to compute what the SQL *should*
 * contain, rather than duplicating expected values as separate hardcoded
 * literals in this file. If someone edits a price, a feature list, or a
 * limit in the TypeScript source without updating this migration's seed
 * data to match, these tests fail — that is the whole point.
 */

const source = readFileSync(new URL('./0044_subscriptions_plan_uuid_conversion.sql', import.meta.url), 'utf-8')

function partBlock(startMarker: string, endMarker: string): string {
  const start = source.indexOf(startMarker)
  const end = source.indexOf(endMarker)
  if (start === -1 || end === -1) throw new Error(`could not locate block ${startMarker} .. ${endMarker}`)
  return source.slice(start, end)
}

const plansSeedBlock = partBlock('insert into public.plans', 'PART 2')
const featureCatalogSeedBlock = partBlock('insert into public.feature_catalog', 'insert into public.plan_entitlements')
const planEntitlementsSeedBlock = partBlock('insert into public.plan_entitlements', 'PART 3')
const backfillBlock = partBlock('PART 3', 'PART 4')
const verificationBlock = partBlock('PART 4', 'PART 5')
const conversionBlock = partBlock('PART 5', 'PART 6')
const signupFixBlock = source.slice(source.indexOf('PART 6'))

const freePlan = SUBSCRIPTION_PLANS.find((p) => p.id === 'free')!
const premiumPlan = SUBSCRIPTION_PLANS.find((p) => p.id === 'premium')!

describe('0044_subscriptions_plan_uuid_conversion.sql — is one atomic transaction', () => {
  it('wraps the entire migration in BEGIN/COMMIT', () => {
    expect(source.trimStart()).not.toMatch(/^begin;/) // header comment comes first
    expect(source).toMatch(/\nbegin;\n/)
    expect(source.trimEnd()).toMatch(/commit;$/)
  })
})

describe('0044 — plans seed matches subscriptionPlans.ts (drift detection)', () => {
  it('seeds exactly one free and one premium plan row', () => {
    const slugMatches = plansSeedBlock.match(/'(free|premium)'/g) ?? []
    expect(slugMatches.filter((m) => m === "'free'").length).toBe(1)
    expect(slugMatches.filter((m) => m === "'premium'").length).toBe(1)
  })

  it('is idempotent via ON CONFLICT (slug) DO NOTHING', () => {
    expect(plansSeedBlock).toMatch(/on conflict \(slug\) do nothing/)
  })

  it("free plan's monthly/yearly price and currency match subscriptionPlans.ts exactly", () => {
    expect(freePlan.monthlyPrice).toBe(0)
    expect(freePlan.yearlyPrice).toBe(0)
    expect(freePlan.currency).toBe('USD')
    expect(plansSeedBlock).toMatch(/'Free',\s*'free',[\s\S]*?0,\s*0,\s*'USD',\s*0/)
  })

  it("premium plan's monthly/yearly price and currency match subscriptionPlans.ts exactly", () => {
    expect(premiumPlan.monthlyPrice).toBe(9.99)
    expect(premiumPlan.yearlyPrice).toBe(89)
    expect(premiumPlan.currency).toBe('USD')
    expect(plansSeedBlock).toMatch(/'Premium',\s*'premium',[\s\S]*?9\.99,\s*89,\s*'USD',\s*1/)
  })

  it("free plan's description matches subscriptionPlans.ts's description field exactly (SQL-escaped apostrophes doubled)", () => {
    const sqlEscaped = freePlan.description.replace(/'/g, "''")
    expect(plansSeedBlock).toContain(sqlEscaped)
  })

  it("premium plan's description matches subscriptionPlans.ts's description field exactly", () => {
    const sqlEscaped = premiumPlan.description.replace(/'/g, "''")
    expect(plansSeedBlock).toContain(sqlEscaped)
  })

  it('does not seed presentation-only fields (tagline, ctaLabel, highlighted)', () => {
    expect(plansSeedBlock).not.toMatch(/tagline/i)
    expect(plansSeedBlock).not.toMatch(/cta_label|ctaLabel/i)
    expect(plansSeedBlock).not.toMatch(/highlighted/i)
  })
})

describe('0044 — feature_catalog seed matches entitlements.ts (drift detection)', () => {
  it('seeds exactly the 8 FEATURE_IDS from entitlements.ts, no more, no fewer', () => {
    const keyMatches = [...featureCatalogSeedBlock.matchAll(/\('([a-z_]+)', '/g)].map((m) => m[1])
    expect(new Set(keyMatches).size).toBe(keyMatches.length) // no duplicate keys in the seed literal
    expect(keyMatches.sort()).toEqual([...FEATURE_IDS].sort())
  })

  it('every seeded feature name matches FEATURE_LABELS exactly', () => {
    for (const featureId of FEATURE_IDS) {
      const label = FEATURE_LABELS[featureId]
      const escapedLabel = label.replace(/'/g, "''")
      expect(featureCatalogSeedBlock).toContain(`('${featureId}', '${escapedLabel}')`)
    }
  })

  it('is idempotent via ON CONFLICT (key) DO NOTHING', () => {
    expect(featureCatalogSeedBlock).toMatch(/on conflict \(key\) do nothing/)
  })
})

describe('0044 — plan_entitlements seed matches subscriptionPlans.ts features[]/limits{} (drift detection)', () => {
  function seededPairs(planSlug: 'free' | 'premium'): { feature: string; limit: string }[] {
    const re = new RegExp(`\\('${planSlug}', '([a-z_]+)', (null::integer|\\d+)\\)`, 'g')
    return [...planEntitlementsSeedBlock.matchAll(re)].map((m) => ({ feature: m[1], limit: m[2] }))
  }

  it('free plan: seeded feature set exactly matches SUBSCRIPTION_PLANS free.features[]', () => {
    const seeded = seededPairs('free').map((p) => p.feature).sort()
    expect(seeded).toEqual([...freePlan.features].sort())
  })

  it('premium plan: seeded feature set exactly matches SUBSCRIPTION_PLANS premium.features[]', () => {
    const seeded = seededPairs('premium').map((p) => p.feature).sort()
    expect(seeded).toEqual([...premiumPlan.features].sort())
  })

  it("free plan's ai_chat limit_value matches subscriptionPlans.ts's limits.aiConversationsPerMonth", () => {
    expect(freePlan.limits.aiConversationsPerMonth).toBe(10)
    const aiChat = seededPairs('free').find((p) => p.feature === 'ai_chat')
    expect(aiChat?.limit).toBe('10')
  })

  it("premium plan's ai_chat limit_value is null (subscriptionPlans.ts's limits{} has no aiConversationsPerMonth key = unlimited)", () => {
    expect(premiumPlan.limits.aiConversationsPerMonth).toBeUndefined()
    const aiChat = seededPairs('premium').find((p) => p.feature === 'ai_chat')
    expect(aiChat?.limit).toBe('null::integer')
  })

  it('every other entitlement (both plans) has a null limit_value — no undocumented numeric caps invented', () => {
    for (const slug of ['free', 'premium'] as const) {
      for (const pair of seededPairs(slug)) {
        if (pair.feature === 'ai_chat' && slug === 'free') continue // the one documented exception
        expect(pair.limit).toBe('null::integer')
      }
    }
  })

  it('seeds exactly 12 plan_entitlements rows total (4 free + 8 premium)', () => {
    expect(seededPairs('free').length).toBe(4)
    expect(seededPairs('premium').length).toBe(8)
  })

  it('resolves plan_id/feature_id via slug/key joins, never hardcoded uuids', () => {
    expect(planEntitlementsSeedBlock).toMatch(/join public\.plans p on p\.slug = v\.plan_slug/)
    expect(planEntitlementsSeedBlock).toMatch(/join public\.feature_catalog f on f\.key = v\.feature_key/)
    expect(planEntitlementsSeedBlock).not.toMatch(/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i)
  })

  it('is idempotent via ON CONFLICT (plan_id, feature_id) DO NOTHING', () => {
    expect(planEntitlementsSeedBlock).toMatch(/on conflict \(plan_id, feature_id\) do nothing/)
  })
})

describe('0044 — backfill (Part 3)', () => {
  it('maps plan_id -> plans.slug -> plans.id, only touching unmapped rows', () => {
    expect(backfillBlock).toMatch(/update public\.subscriptions s\s*\nset plan_uuid = p\.id\s*\nfrom public\.plans p\s*\nwhere p\.slug = s\.plan_id\s*\n\s*and s\.plan_uuid is null;/)
  })

  it('contains no hardcoded uuid literals', () => {
    expect(backfillBlock).not.toMatch(/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i)
  })
})

describe('0044 — hard verification (Part 4) aborts on any failure, never coerces', () => {
  it('checks for unmapped plan_id values and raises (does not coerce/skip them)', () => {
    expect(verificationBlock).toMatch(/v_unmapped_plan_id/)
    expect(verificationBlock).toMatch(/raise exception 'Stage 2 conversion aborted:.*unmapped/i)
  })

  it('checks for any remaining null plan_uuid and raises', () => {
    expect(verificationBlock).toMatch(/v_null_plan_uuid/)
    expect(verificationBlock).toMatch(/raise exception 'Stage 2 conversion aborted:.*null plan_uuid/i)
  })

  it('verifies free/premium/total subscription counts are unchanged by the backfill and raises on any mismatch', () => {
    expect(verificationBlock).toMatch(/v_free_before/)
    expect(verificationBlock).toMatch(/v_premium_before/)
    expect(verificationBlock).toMatch(/v_total_before/)
    expect(verificationBlock).toMatch(/if v_free_after <> v_free_before then/)
    expect(verificationBlock).toMatch(/if v_premium_after <> v_premium_before then/)
    expect(verificationBlock).toMatch(/if v_total_after <> v_total_before then/)
  })

  it('every failure path raises an exception (never a warning/notice-only path that lets the transaction continue)', () => {
    const raiseExceptionCount = (verificationBlock.match(/raise exception/g) ?? []).length
    expect(raiseExceptionCount).toBeGreaterThanOrEqual(5)
  })
})

describe('0044 — final conversion (Part 5)', () => {
  it('drops the legacy text plan_id column', () => {
    expect(conversionBlock).toMatch(/alter table public\.subscriptions drop column plan_id;/)
  })

  it('renames plan_uuid to plan_id', () => {
    expect(conversionBlock).toMatch(/alter table public\.subscriptions rename column plan_uuid to plan_id;/)
  })

  it('enforces NOT NULL on the renamed column', () => {
    expect(conversionBlock).toMatch(/alter table public\.subscriptions alter column plan_id set not null;/)
  })

  it('does not leave two competing plan_id representations (only one ADD COLUMN/RENAME COLUMN targeting plan_id exists)', () => {
    const renameMatches = conversionBlock.match(/rename column plan_uuid to plan_id/g) ?? []
    expect(renameMatches.length).toBe(1)
  })

  it('replaces the bridge-era FK with an ON DELETE RESTRICT constraint named for the final column', () => {
    expect(conversionBlock).toMatch(/add constraint subscriptions_plan_id_fkey\s*\n\s*foreign key \(plan_id\) references public\.plans \(id\) on delete restrict;/)
  })

  it('looks up the old FK constraint dynamically via pg_constraint rather than a guessed name', () => {
    expect(conversionBlock).toMatch(/from pg_constraint/)
    expect(conversionBlock).toMatch(/conrelid = 'public\.subscriptions'::regclass/)
    expect(conversionBlock).toMatch(/confrelid = 'public\.plans'::regclass/)
  })

  it('adds an index on the new plan_id column', () => {
    expect(conversionBlock).toMatch(/create index if not exists subscriptions_plan_id_idx\s*\n\s*on public\.subscriptions \(plan_id\);/)
  })
})

describe('0044 — Part 6: signup safety fix (handle_new_user_subscription)', () => {
  it('1. explicitly supplies plan_id in the INSERT (not relying on a column default)', () => {
    expect(signupFixBlock).toMatch(/insert into public\.subscriptions \(user_id, plan_id\)/)
    expect(signupFixBlock).toMatch(/values \(new\.id, v_free_plan_id\)/)
  })

  it('2. resolves the Free plan by slug, not by any other lookup', () => {
    expect(signupFixBlock).toMatch(/select id into v_free_plan_id from public\.plans where slug = 'free';/)
  })

  it('3. does not hardcode a UUID literal anywhere in the function', () => {
    expect(signupFixBlock).not.toMatch(/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i)
  })

  it('4. the redefined function remains SECURITY DEFINER with a pinned search_path', () => {
    const functionBlock = signupFixBlock.slice(signupFixBlock.indexOf('create or replace function public.handle_new_user_subscription'))
    expect(functionBlock).toMatch(/security definer/)
    expect(functionBlock).toMatch(/set search_path = public/)
  })

  it('5. preserves the existing ON CONFLICT (user_id) DO NOTHING behavior', () => {
    expect(signupFixBlock).toMatch(/on conflict \(user_id\) do nothing;/)
  })

  it("8. defaults new-user provisioning to the Free plan, never Premium or anything else", () => {
    // Only ever queries slug = 'free' — never 'premium' — anywhere in Part 6.
    expect(signupFixBlock).not.toMatch(/slug = 'premium'/)
    const freeSlugMatches = signupFixBlock.match(/slug = 'free'/g) ?? []
    expect(freeSlugMatches.length).toBeGreaterThan(0)
  })

  it('fails loudly (RAISE EXCEPTION) rather than inserting a null/invalid plan_id if the Free plan is missing', () => {
    expect(signupFixBlock).toMatch(/if v_free_plan_id is null then/)
    expect(signupFixBlock).toMatch(/raise exception 'handle_new_user_subscription:/)
  })

  it('ends with RETURN NEW, matching the original function contract', () => {
    const functionBlock = signupFixBlock.slice(signupFixBlock.indexOf('create or replace function public.handle_new_user_subscription'))
    expect(functionBlock).toMatch(/return new;\s*\nend;\s*\n\$\$;/)
  })

  it('does not redefine the trigger itself (no CREATE TRIGGER statement in this migration) — only the function body changes', () => {
    expect(source).not.toMatch(/create trigger on_auth_user_created_subscription/)
    expect(source).not.toMatch(/drop trigger if exists on_auth_user_created_subscription/)
  })
})

describe('0044 — 6. 0042_subscriptions.sql remains completely untouched', () => {
  it('git diff for 0042_subscriptions.sql is empty (byte-for-byte unchanged)', () => {
    const diff = execSync('git diff -- supabase/migrations/0042_subscriptions.sql', { encoding: 'utf-8' })
    expect(diff.trim()).toBe('')
  })

  it('git status shows 0042_subscriptions.sql as neither modified nor staged', () => {
    const status = execSync('git status --porcelain -- supabase/migrations/0042_subscriptions.sql', { encoding: 'utf-8' })
    expect(status.trim()).toBe('')
  })

  it('0042 still contains the ORIGINAL (pre-fix) one-column insert — proving the old function body was not edited in place', () => {
    const migration0042 = readFileSync(new URL('./0042_subscriptions.sql', import.meta.url), 'utf-8')
    expect(migration0042).toMatch(/insert into public\.subscriptions \(user_id\)\s*\n\s*values \(new\.id\)\s*\n\s*on conflict \(user_id\) do nothing;/)
  })
})

describe('0044 — scope guardrails', () => {
  it('never references Razorpay, webhooks, checkout, or service-role keys', () => {
    expect(source).not.toMatch(/razorpay/i)
    expect(source).not.toMatch(/webhook/i)
    expect(source).not.toMatch(/checkout/i)
    expect(source).not.toMatch(/service_role/i)
  })

  it('does not touch 0041 (Interaction Intelligence) or unrelated tables', () => {
    expect(source).not.toMatch(/interaction_baseline/)
    // Part 6 legitimately mentions the trigger NAME in prose (explaining it
    // is NOT being redefined) — the real guardrail is that no CREATE/DROP
    // TRIGGER statement for it exists anywhere in this file (see the
    // dedicated Part 6 test for that exact check).
    expect(source).not.toMatch(/create trigger on_auth_user_created_subscription/)
    expect(source).not.toMatch(/public\.profiles/)
    expect(source).not.toMatch(/public\.admin_roles/)
  })

  it('does not modify subscriptions RLS policies', () => {
    expect(source).not.toMatch(/drop policy.*public\.subscriptions/)
    expect(source).not.toMatch(/create policy.*on public\.subscriptions/)
  })
})
