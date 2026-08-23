import { execSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

/**
 * Structural / source-scan tests for this migration — same constraint as
 * every other migration test in this project (no local Postgres available
 * here).
 */

const source = readFileSync(new URL('./0052_admin_subscription_visibility.sql', import.meta.url), 'utf-8')

function functionBlock(signature: string): string {
  const marker = `create or replace function public.${signature}`
  const start = source.indexOf(marker)
  if (start === -1) throw new Error(`could not find function ${signature}`)
  const end = source.indexOf('\n$$;', start)
  if (end === -1) throw new Error(`could not find end of function ${signature}`)
  return source.slice(start, end)
}

const block = functionBlock('admin_list_subscriptions(')

describe('0052 — admin_list_subscriptions is admin-gated', () => {
  it('checks public.is_admin() as the first statement in the body', () => {
    const bodyStart = block.indexOf('begin')
    const isAdminCheckIndex = block.indexOf('if not public.is_admin() then')
    expect(isAdminCheckIndex).toBeGreaterThan(bodyStart)
    const betweenBeginAndCheck = block.slice(bodyStart + 'begin'.length, isAdminCheckIndex)
    // Only variable-declared defaults (v_page/v_page_size/v_search, assigned
    // in the declare block, not here) may precede it — nothing executable.
    expect(betweenBeginAndCheck.trim()).toBe('')
  })

  it('is stable security definer with a pinned search_path', () => {
    expect(block).toMatch(/stable/)
    expect(block).toMatch(/security definer/)
    expect(block).toMatch(/set search_path = public/)
  })

  it('has EXECUTE explicitly revoked from anon and granted only to authenticated', () => {
    const sig = 'admin_list_subscriptions\\(text, text, text, text, integer, integer\\)'
    expect(source).toMatch(new RegExp(`revoke all on function public\\.${sig} from public;`))
    expect(source).toMatch(new RegExp(`revoke execute on function public\\.${sig} from anon;`))
    expect(source).toMatch(new RegExp(`grant execute on function public\\.${sig} to authenticated;`))
  })
})

describe('0052 — READ-ONLY: no mutation of any kind', () => {
  it('contains no INSERT, UPDATE, or DELETE statement anywhere in the file', () => {
    expect(source).not.toMatch(/insert into/i)
    expect(source).not.toMatch(/update public\./i)
    expect(source).not.toMatch(/\bdelete from\b/i)
  })

  it('contains no DROP TABLE or TRUNCATE', () => {
    expect(source).not.toMatch(/drop table/i)
    expect(source).not.toMatch(/\btruncate\b/i)
  })

  it('does not call admin_set_user_subscription from within admin_list_subscriptions\' own function body (the header comment legitimately names it in prose explaining it is NOT used)', () => {
    expect(block).not.toMatch(/admin_set_user_subscription/)
  })

  it('does not add or modify any RLS policy', () => {
    expect(source).not.toMatch(/create policy/i)
    expect(source).not.toMatch(/alter policy/i)
    expect(source).not.toMatch(/drop policy/i)
  })
})

describe('0052 — does not expose sensitive fields', () => {
  it('never selects subscription_events or its payload column', () => {
    expect(block).not.toMatch(/subscription_events/)
    expect(block).not.toMatch(/\.payload\b/)
  })

  it('never references a service-role key, webhook secret, or live-looking credential', () => {
    expect(source).not.toMatch(/service_role/i)
    expect(source).not.toMatch(/RAZORPAY_KEY_SECRET/)
    expect(source).not.toMatch(/RAZORPAY_WEBHOOK_SECRET/)
    expect(source).not.toMatch(/rzp_(live|test)_/)
  })

  it('the returned columns are exactly the documented allowlist, in order', () => {
    expect(source).toMatch(
      /returns table \(\s*\n\s*user_id uuid,\s*\n\s*full_name text,\s*\n\s*email text,\s*\n\s*plan_slug text,\s*\n\s*plan_name text,\s*\n\s*status text,\s*\n\s*billing_interval text,\s*\n\s*provider text,\s*\n\s*provider_subscription_id text,\s*\n\s*current_period_start timestamptz,\s*\n\s*current_period_end timestamptz,\s*\n\s*cancel_at_period_end boolean,\s*\n\s*cancelled_at timestamptz,\s*\n\s*updated_at timestamptz,\s*\n\s*total_count bigint\s*\n\)/,
    )
  })
})

describe('0052 — search/filter parameters are bound, not concatenated (no injection surface)', () => {
  it('uses only parameterized ilike/equality comparisons, never string concatenation into executable SQL', () => {
    expect(block).not.toMatch(/execute\s+['"]/i)
    expect(block).not.toMatch(/format\(/i)
  })

  it('search matches name/email (ilike), exact user id, and exact provider_subscription_id', () => {
    expect(block).toMatch(/p\.full_name ilike '%' \|\| v_search \|\| '%'/)
    expect(block).toMatch(/p\.email ilike '%' \|\| v_search \|\| '%'/)
    expect(block).toMatch(/s\.user_id::text = v_search/)
    expect(block).toMatch(/s\.provider_subscription_id = v_search/)
  })
})

describe('0052 — pagination bounds are clamped server-side', () => {
  it('page_size is clamped between 1 and 100, page is clamped to at least 1', () => {
    expect(block).toMatch(/v_page integer := greatest\(coalesce\(p_page, 1\), 1\);/)
    expect(block).toMatch(/v_page_size integer := least\(greatest\(coalesce\(p_page_size, 25\), 1\), 100\);/)
  })
})

describe('0052 — historical migrations remain byte-for-byte untouched', () => {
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
  ]

  for (const file of historicalFiles) {
    it(`${file} has an empty git diff`, () => {
      const diff = execSync(`git diff -- supabase/migrations/${file}`, { encoding: 'utf-8' })
      expect(diff.trim()).toBe('')
    })
  }
})
