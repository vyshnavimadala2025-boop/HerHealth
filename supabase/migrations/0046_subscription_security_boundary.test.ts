import { execSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

/**
 * Structural / source-scan tests for this migration — same constraint as
 * every other migration test in this project (no local Postgres available
 * here): these tests exercise the SQL TEXT (function bodies, grants,
 * policy statements) rather than a live database, matching the established
 * pattern in 0042-0045's test files.
 */

const source = readFileSync(new URL('./0046_subscription_security_boundary.sql', import.meta.url), 'utf-8')

function functionBlock(signature: string): string {
  const marker = `create or replace function public.${signature}`
  const start = source.indexOf(marker)
  if (start === -1) throw new Error(`could not find function ${signature}`)
  const end = source.indexOf('\n$$;', start)
  if (end === -1) throw new Error(`could not find end of function ${signature}`)
  return source.slice(start, end)
}

describe('0046 — Part 1: the subscriptions self-grant policy is removed', () => {
  it('drops "Users can update own subscription"', () => {
    expect(source).toMatch(/drop policy if exists "Users can update own subscription" on public\.subscriptions;/)
  })

  it('does not add any replacement INSERT/UPDATE/DELETE policy on subscriptions', () => {
    const policyStatements = [...source.matchAll(/create policy "[^"]+"\s*\n\s*on public\.(\w+) for (\w+)/g)]
    const subscriptionsWritePolicies = policyStatements.filter(
      ([, table, op]) => table === 'subscriptions' && op !== 'select',
    )
    expect(subscriptionsWritePolicies).toEqual([])
  })

  it('leaves the read policy alone (no drop/recreate of "Users can read own subscription")', () => {
    expect(source).not.toMatch(/drop policy if exists "Users can read own subscription"/)
  })
})

describe('0046 — self-service RPCs are auth.uid()-scoped, not admin-gated, and take no user-identifying parameter', () => {
  it('cancel_own_subscription() and downgrade_own_subscription_to_free() both have empty parameter lists', () => {
    expect(source).toMatch(/create or replace function public\.cancel_own_subscription\(\)/)
    expect(source).toMatch(/create or replace function public\.downgrade_own_subscription_to_free\(\)/)
  })

  it('cancel_own_subscription scopes its UPDATE to auth.uid(), never a caller-supplied id', () => {
    const block = functionBlock('cancel_own_subscription(')
    expect(block).toMatch(/where s\.user_id = auth\.uid\(\)/)
    expect(block).not.toMatch(/if not public\.is_admin\(\)/)
  })

  it('downgrade_own_subscription_to_free scopes its UPDATE to auth.uid(), never a caller-supplied id', () => {
    const block = functionBlock('downgrade_own_subscription_to_free(')
    expect(block).toMatch(/where s\.user_id = auth\.uid\(\)/)
    expect(block).not.toMatch(/if not public\.is_admin\(\)/)
  })

  it('cancel_own_subscription never touches plan_id — it can only reduce/maintain access, never grant it', () => {
    const block = functionBlock('cancel_own_subscription(')
    expect(block).not.toMatch(/plan_id\s*=/)
  })

  it('downgrade_own_subscription_to_free resolves the free plan id server-side, never accepts it as input', () => {
    const block = functionBlock('downgrade_own_subscription_to_free(')
    expect(block).toMatch(/select id into v_free_plan_id from public\.plans where slug = 'free';/)
    expect(block).toMatch(/plan_id = v_free_plan_id/)
  })

  it('both self-service RPCs are security definer with a pinned search_path', () => {
    for (const name of ['cancel_own_subscription(', 'downgrade_own_subscription_to_free(']) {
      const block = functionBlock(name)
      expect(block).toMatch(/security definer/)
      expect(block).toMatch(/set search_path = public/)
    }
  })

  it('both self-service RPCs have EXECUTE explicitly revoked from anon and granted only to authenticated', () => {
    for (const rpc of ['cancel_own_subscription()', 'downgrade_own_subscription_to_free()']) {
      const escaped = rpc.replace(/[()]/g, (m) => `\\${m}`)
      expect(source).toMatch(new RegExp(`revoke execute on function public\\.${escaped} from anon;`))
      expect(source).toMatch(new RegExp(`grant execute on function public\\.${escaped} to authenticated;`))
    }
  })

  it('both self-service RPCs record a subscription_events row', () => {
    for (const name of ['cancel_own_subscription(', 'downgrade_own_subscription_to_free(']) {
      const block = functionBlock(name)
      expect(block).toMatch(/insert into public\.subscription_events \(user_id, event_type, payload\)/)
    }
  })
})

describe('0046 — admin_set_user_subscription is the sole admin-gated, arbitrary-user-targeting path', () => {
  const signature =
    'admin_set_user_subscription(uuid, uuid, text, text, timestamptz, timestamptz, timestamptz, timestamptz, boolean, timestamptz)'
  const block = functionBlock('admin_set_user_subscription(')

  it('is defined with the expected 10-parameter signature', () => {
    expect(source).toMatch(/create or replace function public\.admin_set_user_subscription\(/)
    expect(source).toMatch(/p_user_id uuid,/)
    expect(source).toMatch(/p_plan_id uuid,/)
  })

  it('checks public.is_admin() as the first statement in the body, before touching any input', () => {
    const bodyStart = block.indexOf('begin')
    const isAdminCheckIndex = block.indexOf('if not public.is_admin() then')
    expect(isAdminCheckIndex).toBeGreaterThan(bodyStart)
    const betweenBeginAndCheck = block.slice(bodyStart + 'begin'.length, isAdminCheckIndex).trim()
    expect(betweenBeginAndCheck).toBe('')
  })

  it('is security definer with a pinned search_path', () => {
    expect(block).toMatch(/security definer/)
    expect(block).toMatch(/set search_path = public/)
  })

  it('has EXECUTE explicitly revoked from anon and granted only to authenticated', () => {
    const escaped = signature.replace(/[()]/g, (m) => `\\${m}`)
    expect(source).toMatch(new RegExp(`revoke execute on function public\\.${escaped} from anon;`))
    expect(source).toMatch(new RegExp(`grant execute on function public\\.${escaped} to authenticated;`))
  })

  it('does not accept or reference provider_customer_id / provider_subscription_id (deliberately deferred)', () => {
    expect(block).not.toMatch(/provider_customer_id/)
    expect(block).not.toMatch(/provider_subscription_id/)
  })

  it('does not duplicate status/plan validation already covered by table constraints', () => {
    expect(block).not.toMatch(/raise exception 'invalid/i)
    expect(block).not.toMatch(/if p_status/i)
  })

  it('records a subscription_events row including the calling admin id', () => {
    expect(block).toMatch(/insert into public\.subscription_events \(user_id, event_type, payload\)/)
    expect(block).toMatch(/'admin_id', auth\.uid\(\)/)
  })

  it('is the only one of the three RPCs that accepts a p_user_id parameter', () => {
    expect(functionBlock('cancel_own_subscription(')).not.toMatch(/p_user_id/)
    expect(functionBlock('downgrade_own_subscription_to_free(')).not.toMatch(/p_user_id/)
  })
})

describe('0046 — no destructive statements, no service-role, no actual Razorpay code, no unrelated RLS changes', () => {
  it('contains no DROP TABLE, TRUNCATE, or DELETE FROM anywhere', () => {
    expect(source).not.toMatch(/drop table/i)
    expect(source).not.toMatch(/\btruncate\b/i)
    expect(source).not.toMatch(/delete from/i)
  })

  it('never uses the service-role key (comment-only mentions of "Razorpay"/"webhook" are expected narrative context in this migration\'s header — see the header comment itself — but no actual secret/API integration exists anywhere in this file)', () => {
    expect(source).not.toMatch(/service_role/i)
    expect(source).not.toMatch(/RAZORPAY_KEY/i)
    expect(source).not.toMatch(/RAZORPAY_WEBHOOK_SECRET/i)
    expect(source).not.toMatch(/Deno\.env/)
    expect(source).not.toMatch(/https?:\/\//)
  })

  it('does not touch plans, feature_catalog, or plan_entitlements RLS/policies', () => {
    const policyStatements = [...source.matchAll(/on public\.(\w+) for/g)]
    for (const [, table] of policyStatements) {
      expect(['subscriptions']).toContain(table)
    }
  })

  it('does not alter subscriptions_status_check (only relies on / mentions the existing constraint in comments)', () => {
    expect(source).not.toMatch(/alter table public\.subscriptions[\s\S]{0,80}subscriptions_status_check/)
    expect(source).not.toMatch(/drop constraint[\s\S]{0,10}subscriptions_status_check/)
    expect(source).not.toMatch(/check \(status in/)
  })
})

describe('0046 — historical migrations remain byte-for-byte untouched', () => {
  it('0042_subscriptions.sql has an empty git diff', () => {
    const diff = execSync('git diff -- supabase/migrations/0042_subscriptions.sql', { encoding: 'utf-8' })
    expect(diff.trim()).toBe('')
  })

  it('0043_subscriptions_plan_model.sql has an empty git diff', () => {
    const diff = execSync('git diff -- supabase/migrations/0043_subscriptions_plan_model.sql', { encoding: 'utf-8' })
    expect(diff.trim()).toBe('')
  })

  it('0044_subscriptions_plan_uuid_conversion.sql has an empty git diff', () => {
    const diff = execSync('git diff -- supabase/migrations/0044_subscriptions_plan_uuid_conversion.sql', { encoding: 'utf-8' })
    expect(diff.trim()).toBe('')
  })

  it('0045_admin_plan_management.sql has an empty git diff', () => {
    const diff = execSync('git diff -- supabase/migrations/0045_admin_plan_management.sql', { encoding: 'utf-8' })
    expect(diff.trim()).toBe('')
  })
})
