import { execSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

/**
 * Structural / source-scan tests for this migration — same constraint as
 * every other migration test in this project (no local Postgres available
 * here).
 */

const source = readFileSync(new URL('./0047_razorpay_provider_foundation.sql', import.meta.url), 'utf-8')

function functionBlock(signature: string): string {
  const marker = `create or replace function public.${signature}`
  const start = source.indexOf(marker)
  if (start === -1) throw new Error(`could not find function ${signature}`)
  const end = source.indexOf('\n$$;', start)
  if (end === -1) throw new Error(`could not find end of function ${signature}`)
  return source.slice(start, end)
}

describe('0047 — Part 1: plans gets per-interval Razorpay plan id columns', () => {
  it('adds provider_plan_id_monthly and provider_plan_id_yearly as nullable text', () => {
    expect(source).toMatch(/add column if not exists provider_plan_id_monthly text/)
    expect(source).toMatch(/add column if not exists provider_plan_id_yearly text/)
  })

  it('does not add a single combined provider_plan_id column (Razorpay plans are period-fixed — two are required)', () => {
    expect(source).not.toMatch(/add column if not exists provider_plan_id text/)
  })
})

describe('0047 — Part 2: subscriptions gets provider identifier columns', () => {
  it('adds provider, provider_customer_id, provider_subscription_id as nullable text', () => {
    expect(source).toMatch(/add column if not exists provider text/)
    expect(source).toMatch(/add column if not exists provider_customer_id text/)
    expect(source).toMatch(/add column if not exists provider_subscription_id text/)
  })

  it('does not reuse or rename the existing stripe_customer_id/stripe_subscription_id columns', () => {
    expect(source).not.toMatch(/rename column stripe_customer_id/)
    expect(source).not.toMatch(/rename column stripe_subscription_id/)
    expect(source).not.toMatch(/drop column stripe_customer_id/)
    expect(source).not.toMatch(/drop column stripe_subscription_id/)
  })

  it('restricts provider to null or the literal \'razorpay\' (matches the plans.currency USD-only precedent)', () => {
    expect(source).toMatch(/constraint subscriptions_provider_check\s*\n\s*check \(provider is null or provider = 'razorpay'\)/)
  })
})

describe('0047 — Part 3: record_own_subscription_provider_mapping is self-service and provider-mapping-only', () => {
  const block = functionBlock('record_own_subscription_provider_mapping(')

  it('is defined with the expected 3-parameter signature', () => {
    expect(source).toMatch(/create or replace function public\.record_own_subscription_provider_mapping\(/)
    expect(source).toMatch(/p_provider text,/)
    expect(source).toMatch(/p_provider_subscription_id text,/)
    expect(source).toMatch(/p_provider_customer_id text default null/)
  })

  it('scopes its UPDATE to auth.uid(), never a caller-supplied user id (no p_user_id parameter exists)', () => {
    expect(block).toMatch(/where s\.user_id = auth\.uid\(\)/)
    expect(block).not.toMatch(/p_user_id/)
  })

  it('is not admin-gated (self-service, like the Stage 6A self-service RPCs)', () => {
    expect(block).not.toMatch(/if not public\.is_admin\(\)/)
  })

  it('SECURITY-CRITICAL: writes ONLY provider/provider_subscription_id/provider_customer_id — never plan_id, status, or any period/trial/cancellation field', () => {
    expect(block).toMatch(/set\s*\n\s*provider = p_provider,\s*\n\s*provider_subscription_id = p_provider_subscription_id,\s*\n\s*provider_customer_id = coalesce/)
    expect(block).not.toMatch(/plan_id\s*=/)
    expect(block).not.toMatch(/status\s*=/)
    expect(block).not.toMatch(/current_period_start\s*=/)
    expect(block).not.toMatch(/current_period_end\s*=/)
    expect(block).not.toMatch(/trial_start\s*=/)
    expect(block).not.toMatch(/trial_end\s*=/)
    expect(block).not.toMatch(/cancel_at_period_end\s*=/)
    expect(block).not.toMatch(/cancelled_at\s*=/)
  })

  it('is security definer with a pinned search_path', () => {
    expect(block).toMatch(/security definer/)
    expect(block).toMatch(/set search_path = public/)
  })

  it('has EXECUTE explicitly revoked from anon and granted only to authenticated', () => {
    const sig = 'record_own_subscription_provider_mapping\\(text, text, text\\)'
    expect(source).toMatch(new RegExp(`revoke execute on function public\\.${sig} from anon;`))
    expect(source).toMatch(new RegExp(`grant execute on function public\\.${sig} to authenticated;`))
  })

  it('records a subscription_events row', () => {
    expect(block).toMatch(/insert into public\.subscription_events \(user_id, event_type, payload\)/)
    expect(block).toMatch(/'provider_subscription_created'/)
  })
})

describe('0047 — does not create a Razorpay customer, a webhook RPC, or touch subscription_events schema', () => {
  it('does not add any function whose name suggests webhook handling', () => {
    expect(source).not.toMatch(/create or replace function public\.\w*webhook\w*/i)
  })

  it('does not alter subscription_events schema (only relies on it in comments/inserts)', () => {
    expect(source).not.toMatch(/alter table public\.subscription_events/)
  })
})

describe('0047 — no destructive statements, no live credentials, no unrelated RLS changes', () => {
  it('contains no DROP TABLE, TRUNCATE, or DELETE FROM anywhere', () => {
    expect(source).not.toMatch(/drop table/i)
    expect(source).not.toMatch(/\btruncate\b/i)
    expect(source).not.toMatch(/delete from/i)
  })

  it('contains no service-role reference and no literal-looking API key/secret value', () => {
    expect(source).not.toMatch(/service_role/i)
    expect(source).not.toMatch(/rzp_(live|test)_/)
    expect(source).not.toMatch(/Deno\.env/)
  })

  it('does not add or modify any RLS policy (no CREATE/ALTER/DROP POLICY anywhere)', () => {
    expect(source).not.toMatch(/create policy/i)
    expect(source).not.toMatch(/alter policy/i)
    expect(source).not.toMatch(/drop policy/i)
  })

  it('does not touch subscriptions_status_check or add a new status value', () => {
    expect(source).not.toMatch(/alter table public\.subscriptions[\s\S]{0,80}subscriptions_status_check/)
    expect(source).not.toMatch(/check \(status in/)
  })
})

describe('0047 — historical migrations remain byte-for-byte untouched', () => {
  const historicalFiles = [
    '0042_subscriptions.sql',
    '0043_subscriptions_plan_model.sql',
    '0044_subscriptions_plan_uuid_conversion.sql',
    '0045_admin_plan_management.sql',
    '0046_subscription_security_boundary.sql',
  ]

  for (const file of historicalFiles) {
    it(`${file} has an empty git diff`, () => {
      const diff = execSync(`git diff -- supabase/migrations/${file}`, { encoding: 'utf-8' })
      expect(diff.trim()).toBe('')
    })
  }
})
