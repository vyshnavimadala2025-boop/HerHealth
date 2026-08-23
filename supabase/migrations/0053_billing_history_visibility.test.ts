import { execSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

/**
 * Structural / source-scan tests for this migration — same constraint as
 * every other migration test in this project (no local Postgres available
 * here).
 */

const source = readFileSync(new URL('./0053_billing_history_visibility.sql', import.meta.url), 'utf-8')

function functionBlock(signature: string): string {
  const marker = `create or replace function public.${signature}`
  const start = source.indexOf(marker)
  if (start === -1) throw new Error(`could not find function ${signature}`)
  const end = source.indexOf('\n$$;', start)
  if (end === -1) throw new Error(`could not find end of function ${signature}`)
  return source.slice(start, end)
}

const block = functionBlock('list_own_subscription_events(')

describe('0053 — list_own_subscription_events is self-service only (no user_id parameter)', () => {
  it('the function signature accepts only pagination parameters, never a user id', () => {
    expect(source).toMatch(/create or replace function public\.list_own_subscription_events\(\s*\n\s*p_page integer default 1,\s*\n\s*p_page_size integer default 25\s*\n\)/)
  })

  it('scopes every row to auth.uid() with no other identity input anywhere in the body', () => {
    expect(block).toMatch(/where e\.user_id = auth\.uid\(\)/)
    expect(block).not.toMatch(/p_user_id/)
  })

  it('is stable security definer with a pinned search_path', () => {
    expect(block).toMatch(/stable/)
    expect(block).toMatch(/security definer/)
    expect(block).toMatch(/set search_path = public/)
  })

  it('has EXECUTE explicitly revoked from anon and granted only to authenticated', () => {
    const sig = 'list_own_subscription_events\\(integer, integer\\)'
    expect(source).toMatch(new RegExp(`revoke all on function public\\.${sig} from public;`))
    expect(source).toMatch(new RegExp(`revoke execute on function public\\.${sig} from anon;`))
    expect(source).toMatch(new RegExp(`grant execute on function public\\.${sig} to authenticated;`))
  })
})

describe('0053 — READ-ONLY: no mutation of any kind', () => {
  it('contains no INSERT, UPDATE, or DELETE statement anywhere in the file', () => {
    expect(source).not.toMatch(/insert into/i)
    expect(source).not.toMatch(/update public\./i)
    expect(source).not.toMatch(/\bdelete from\b/i)
  })

  it('contains no DROP TABLE or TRUNCATE', () => {
    expect(source).not.toMatch(/drop table/i)
    expect(source).not.toMatch(/\btruncate\b/i)
  })

  it('does not add or modify any RLS policy', () => {
    expect(source).not.toMatch(/create policy/i)
    expect(source).not.toMatch(/alter policy/i)
    expect(source).not.toMatch(/drop policy/i)
  })
})

describe('0053 — does not expose sensitive or unrelated data', () => {
  it('never selects the payload column, in the function body (the header comment legitimately discusses it in prose)', () => {
    expect(block).not.toMatch(/\.payload\b/)
    expect(block).not.toMatch(/\bpayload\b/)
  })

  it('never references a service-role key, webhook secret, admin id, or live-looking credential', () => {
    expect(source).not.toMatch(/service_role/i)
    expect(source).not.toMatch(/RAZORPAY_KEY_SECRET/)
    expect(source).not.toMatch(/RAZORPAY_WEBHOOK_SECRET/)
    expect(source).not.toMatch(/rzp_(live|test)_/)
    expect(block).not.toMatch(/admin_id/)
  })

  it('never selects an amount or currency column (this codebase stores neither)', () => {
    expect(block).not.toMatch(/\bamount\b/)
    expect(block).not.toMatch(/\bcurrency\b/)
  })

  it('the returned columns are exactly the documented allowlist, in order', () => {
    expect(source).toMatch(
      /returns table \(\s*\n\s*event_type text,\s*\n\s*occurred_at timestamptz,\s*\n\s*provider_payment_id text,\s*\n\s*total_count bigint\s*\n\)/,
    )
  })

  it('provider_payment_id is populated only for payment_verified rows, never raw for any other event type', () => {
    expect(block).toMatch(/case when e\.event_type = 'payment_verified' then e\.provider_event_id else null end as provider_payment_id/)
  })
})

describe('0053 — pagination bounds are clamped server-side', () => {
  it('page_size is clamped between 1 and 100, page is clamped to at least 1', () => {
    expect(block).toMatch(/v_page integer := greatest\(coalesce\(p_page, 1\), 1\);/)
    expect(block).toMatch(/v_page_size integer := least\(greatest\(coalesce\(p_page_size, 25\), 1\), 100\);/)
  })

  it('uses count(*) over() for total_count rather than a second query', () => {
    expect(block).toMatch(/count\(\*\) over\(\) as total_count/)
  })
})

describe('0053 — deterministic ordering', () => {
  it('orders newest-first by occurred_at, with created_at as a tiebreaker', () => {
    expect(block).toMatch(/order by e\.occurred_at desc, e\.created_at desc/)
  })
})

describe('0053 — no injection surface', () => {
  it('uses only parameterized/bound comparisons, never string concatenation into executable SQL', () => {
    expect(block).not.toMatch(/execute\s+['"]/i)
    expect(block).not.toMatch(/format\(/i)
  })
})

describe('0053 — historical migrations remain byte-for-byte untouched', () => {
  const historicalFiles = [
    '0019_admin_roles.sql',
    '0022_admin_list_users.sql',
    '0023_admin_user_detail.sql',
    '0042_subscriptions.sql',
    '0043_subscriptions_plan_model.sql',
    '0044_subscriptions_plan_uuid_conversion.sql',
    '0045_admin_plan_management.sql',
    '0046_subscription_security_boundary.sql',
    '0047_razorpay_provider_foundation.sql',
    '0048_razorpay_payment_verification.sql',
    '0049_razorpay_verification_correction.sql',
    '0050_razorpay_webhook_lifecycle.sql',
    '0051_razorpay_webhook_trusted_execution.sql',
    '0052_admin_subscription_visibility.sql',
  ]

  for (const file of historicalFiles) {
    it(`${file} has an empty git diff`, () => {
      const diff = execSync(`git diff -- supabase/migrations/${file}`, { encoding: 'utf-8' })
      expect(diff.trim()).toBe('')
    })
  }
})
