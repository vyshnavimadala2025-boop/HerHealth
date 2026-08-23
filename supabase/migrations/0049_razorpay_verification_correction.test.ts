import { execSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

/**
 * Structural / source-scan tests for this migration — same constraint as
 * every other migration test in this project (no local Postgres available
 * here). This file specifically proves the pgcrypto/secret-as-parameter
 * flaw found in 0048 is actually gone, not just renamed.
 */

const source = readFileSync(new URL('./0049_razorpay_verification_correction.sql', import.meta.url), 'utf-8')

function functionBlock(signature: string): string {
  const marker = `create or replace function public.${signature}`
  const start = source.indexOf(marker)
  if (start === -1) throw new Error(`could not find function ${signature}`)
  const end = source.indexOf('\n$$;', start)
  if (end === -1) throw new Error(`could not find end of function ${signature}`)
  return source.slice(start, end)
}

describe('0049 — the old 6-parameter (secret-accepting) signature is dropped', () => {
  it('drops verify_and_activate_own_subscription(text, text, text, text, timestamptz, timestamptz)', () => {
    expect(source).toMatch(
      /drop function if exists public\.verify_and_activate_own_subscription\(text, text, text, text, timestamptz, timestamptz\);/,
    )
  })
})

describe('0049 — the new verify_and_activate_own_subscription accepts NO secret and NO signature', () => {
  const block = functionBlock('verify_and_activate_own_subscription(')

  it('SECURITY-CRITICAL: has exactly 4 parameters, none named for a secret or signature', () => {
    expect(source).toMatch(
      /create or replace function public\.verify_and_activate_own_subscription\(\s*\n\s*p_provider_payment_id text,\s*\n\s*p_status text,\s*\n\s*p_current_period_start timestamptz default null,\s*\n\s*p_current_period_end timestamptz default null\s*\n\)/,
    )
    expect(block).not.toMatch(/p_provider_signature/)
    expect(block).not.toMatch(/p_provider_key_secret/)
  })

  it('SECURITY-CRITICAL: contains no hmac(/pgcrypto call anywhere in the function body — verification is not performed here any more', () => {
    expect(block).not.toMatch(/hmac\(/)
    expect(block).not.toMatch(/encode\(/)
  })

  it('still reads the row for auth.uid() first and rejects when there is no pending checkout', () => {
    expect(block).toMatch(/select \* into v_row from public\.subscriptions where user_id = auth\.uid\(\);/)
    expect(block).toMatch(/no pending checkout to verify/)
  })

  it('still activates using pending_plan_id/pending_billing_interval from the row, never from a parameter', () => {
    expect(block).toMatch(/plan_id = v_row\.pending_plan_id/)
    expect(block).toMatch(/billing_interval = v_row\.pending_billing_interval/)
    expect(block).not.toMatch(/p_plan_id/)
    expect(block).not.toMatch(/p_billing_interval\b/)
  })

  it('still idempotent via subscription_events.provider_event_id — a duplicate payment id skips the mutation entirely', () => {
    expect(block).toMatch(/on conflict \(provider_event_id\) do nothing/)
    expect(block).toMatch(/if v_event_id is null then/)
  })

  it('is security definer with a pinned search_path', () => {
    expect(block).toMatch(/security definer/)
    expect(block).toMatch(/set search_path = public/)
  })

  it('has EXECUTE explicitly revoked from anon and granted only to authenticated, on the NEW 4-arg signature', () => {
    const sig = 'verify_and_activate_own_subscription\\(text, text, timestamptz, timestamptz\\)'
    expect(source).toMatch(new RegExp(`revoke execute on function public\\.${sig} from anon;`))
    expect(source).toMatch(new RegExp(`grant execute on function public\\.${sig} to authenticated;`))
  })
})

describe('0049 — pgcrypto is not disabled (harmless to leave enabled), no unrelated destructive changes', () => {
  it('does not drop the pgcrypto extension', () => {
    expect(source).not.toMatch(/drop extension/i)
  })

  it('contains no DROP TABLE, TRUNCATE, or DELETE FROM anywhere', () => {
    expect(source).not.toMatch(/drop table/i)
    expect(source).not.toMatch(/\btruncate\b/i)
    expect(source).not.toMatch(/delete from/i)
  })

  it('does not add or modify any RLS policy', () => {
    expect(source).not.toMatch(/create policy/i)
    expect(source).not.toMatch(/alter policy/i)
    expect(source).not.toMatch(/drop policy/i)
  })

  it('does not reference service_role or a live-looking API key', () => {
    expect(source).not.toMatch(/service_role/i)
    expect(source).not.toMatch(/rzp_(live|test)_/)
  })
})

describe('0049 — historical migrations, including 0048 itself, remain byte-for-byte untouched', () => {
  const historicalFiles = [
    '0042_subscriptions.sql',
    '0043_subscriptions_plan_model.sql',
    '0044_subscriptions_plan_uuid_conversion.sql',
    '0045_admin_plan_management.sql',
    '0046_subscription_security_boundary.sql',
    '0047_razorpay_provider_foundation.sql',
    '0048_razorpay_payment_verification.sql',
  ]

  for (const file of historicalFiles) {
    it(`${file} has an empty git diff`, () => {
      const diff = execSync(`git diff -- supabase/migrations/${file}`, { encoding: 'utf-8' })
      expect(diff.trim()).toBe('')
    })
  }
})
