import { execSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

/**
 * Structural / source-scan tests for this migration — same constraint as
 * every other migration test in this project (no local Postgres available
 * here).
 */

const source = readFileSync(new URL('./0048_razorpay_payment_verification.sql', import.meta.url), 'utf-8')

function functionBlock(signature: string): string {
  const marker = `create or replace function public.${signature}`
  const start = source.indexOf(marker)
  if (start === -1) throw new Error(`could not find function ${signature}`)
  const end = source.indexOf('\n$$;', start)
  if (end === -1) throw new Error(`could not find end of function ${signature}`)
  return source.slice(start, end)
}

describe('0048 — Part 1/2: pgcrypto + new subscriptions columns', () => {
  it('enables pgcrypto (required for in-database HMAC verification)', () => {
    expect(source).toMatch(/create extension if not exists pgcrypto;/)
  })

  it('adds provider_payment_id, pending_plan_id, pending_billing_interval as nullable/additive', () => {
    expect(source).toMatch(/add column if not exists provider_payment_id text/)
    expect(source).toMatch(/add column if not exists pending_plan_id uuid references public\.plans \(id\) on delete set null/)
    expect(source).toMatch(/add column if not exists pending_billing_interval text/)
  })

  it('constrains pending_billing_interval to monthly/yearly, matching billing_interval', () => {
    expect(source).toMatch(/constraint subscriptions_pending_billing_interval_check\s*\n\s*check \(pending_billing_interval is null or pending_billing_interval in \('monthly', 'yearly'\)\)/)
  })
})

describe('0048 — Part 3: record_own_subscription_provider_mapping is extended, not duplicated', () => {
  it('drops the old 3-parameter signature before recreating with 5 parameters', () => {
    expect(source).toMatch(/drop function if exists public\.record_own_subscription_provider_mapping\(text, text, text\);/)
  })

  const block = functionBlock('record_own_subscription_provider_mapping(')

  it('is redefined with pending_plan_id/pending_billing_interval parameters', () => {
    expect(block).toMatch(/p_pending_plan_id uuid,/)
    expect(block).toMatch(/p_pending_billing_interval text,/)
  })

  it('still scopes to auth.uid(), still writes only provider/pending fields — never plan_id/status/period fields', () => {
    expect(block).toMatch(/where s\.user_id = auth\.uid\(\)/)
    expect(block).not.toMatch(/\bstatus\s*=/)
    expect(block).not.toMatch(/current_period_start\s*=/)
    expect(block).not.toMatch(/current_period_end\s*=/)
    expect(block).not.toMatch(/cancel_at_period_end\s*=/)
    // plan_id itself must not be set — only pending_plan_id
    expect(block).not.toMatch(/(?<!pending_)plan_id = p_pending_plan_id/)
  })

  it('has EXECUTE explicitly revoked from anon and granted only to authenticated, on the NEW 5-arg signature', () => {
    const sig = 'record_own_subscription_provider_mapping\\(text, text, uuid, text, text\\)'
    expect(source).toMatch(new RegExp(`revoke execute on function public\\.${sig} from anon;`))
    expect(source).toMatch(new RegExp(`grant execute on function public\\.${sig} to authenticated;`))
  })
})

describe('0048 — Part 4: verify_and_activate_own_subscription — the core security property', () => {
  const block = functionBlock('verify_and_activate_own_subscription(')

  it('takes no user_id and no plan_id/billing_interval parameter — only payment/signature/secret/status/period', () => {
    expect(source).toMatch(/create or replace function public\.verify_and_activate_own_subscription\(\s*\n\s*p_provider_payment_id text,\s*\n\s*p_provider_signature text,\s*\n\s*p_provider_key_secret text,\s*\n\s*p_status text,/)
    expect(block).not.toMatch(/p_user_id/)
    expect(block).not.toMatch(/p_plan_id/)
    expect(block).not.toMatch(/p_billing_interval\b/)
  })

  it('SECURITY-CRITICAL: reads the row for auth.uid() first, and computes the HMAC using the ROW\'s own provider_subscription_id, never a parameter', () => {
    expect(block).toMatch(/select \* into v_row from public\.subscriptions where user_id = auth\.uid\(\);/)
    expect(block).toMatch(/hmac\(p_provider_payment_id \|\| '\|' \|\| v_row\.provider_subscription_id, p_provider_key_secret, 'sha256'\)/)
  })

  it('rejects when the computed signature does not match the caller-supplied one', () => {
    expect(block).toMatch(/if v_expected_signature is distinct from p_provider_signature then/)
    expect(block).toMatch(/raise exception 'signature verification failed' using errcode = '42501';/)
  })

  it('rejects when there is no pending checkout to verify against', () => {
    expect(block).toMatch(/no pending checkout to verify/)
  })

  it('SECURITY-CRITICAL: activates using pending_plan_id/pending_billing_interval from the row, never from a parameter', () => {
    expect(block).toMatch(/plan_id = v_row\.pending_plan_id/)
    expect(block).toMatch(/billing_interval = v_row\.pending_billing_interval/)
  })

  it('clears pending_plan_id/pending_billing_interval once consumed', () => {
    expect(block).toMatch(/pending_plan_id = null/)
    expect(block).toMatch(/pending_billing_interval = null/)
  })

  it('is idempotent via subscription_events.provider_event_id — a duplicate payment id skips the mutation entirely', () => {
    expect(block).toMatch(/on conflict \(provider_event_id\) do nothing/)
    expect(block).toMatch(/if v_event_id is null then/)
  })

  it('is security definer with a pinned search_path', () => {
    expect(block).toMatch(/security definer/)
    expect(block).toMatch(/set search_path = public/)
  })

  it('has EXECUTE explicitly revoked from anon and granted only to authenticated', () => {
    const sig = 'verify_and_activate_own_subscription\\(text, text, text, text, timestamptz, timestamptz\\)'
    expect(source).toMatch(new RegExp(`revoke execute on function public\\.${sig} from anon;`))
    expect(source).toMatch(new RegExp(`grant execute on function public\\.${sig} to authenticated;`))
  })

  it('never sets status to anything other than the caller-supplied, already-verified p_status (no hardcoded \'active\' bypassing verification)', () => {
    expect(block).toMatch(/status = p_status/)
    expect(block).not.toMatch(/status = 'active'/)
  })
})

describe('0048 — no destructive statements, no live credentials, no unrelated RLS/status changes', () => {
  it('contains no DROP TABLE, TRUNCATE, or DELETE FROM anywhere', () => {
    expect(source).not.toMatch(/drop table/i)
    expect(source).not.toMatch(/\btruncate\b/i)
    expect(source).not.toMatch(/delete from/i)
  })

  it('contains no service-role reference and no literal-looking API key/secret value', () => {
    expect(source).not.toMatch(/service_role/i)
    expect(source).not.toMatch(/rzp_(live|test)_/)
  })

  it('does not add or modify any RLS policy', () => {
    expect(source).not.toMatch(/create policy/i)
    expect(source).not.toMatch(/alter policy/i)
    expect(source).not.toMatch(/drop policy/i)
  })

  it('does not alter subscriptions_status_check or add a new status value', () => {
    expect(source).not.toMatch(/alter table public\.subscriptions[\s\S]{0,80}subscriptions_status_check/)
    expect(source).not.toMatch(/check \(status in/)
  })
})

describe('0048 — historical migrations remain byte-for-byte untouched', () => {
  const historicalFiles = [
    '0042_subscriptions.sql',
    '0043_subscriptions_plan_model.sql',
    '0044_subscriptions_plan_uuid_conversion.sql',
    '0045_admin_plan_management.sql',
    '0046_subscription_security_boundary.sql',
    '0047_razorpay_provider_foundation.sql',
  ]

  for (const file of historicalFiles) {
    it(`${file} has an empty git diff`, () => {
      const diff = execSync(`git diff -- supabase/migrations/${file}`, { encoding: 'utf-8' })
      expect(diff.trim()).toBe('')
    })
  }
})
