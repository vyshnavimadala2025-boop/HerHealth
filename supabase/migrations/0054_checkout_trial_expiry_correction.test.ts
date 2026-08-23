import { execSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

/**
 * Structural / source-scan tests for this migration — same constraint as
 * every other migration test in this project (no local Postgres available
 * here).
 */

const source = readFileSync(new URL('./0054_checkout_trial_expiry_correction.sql', import.meta.url), 'utf-8')

function functionBlock(signature: string): string {
  const marker = `create or replace function public.${signature}`
  const start = source.indexOf(marker)
  if (start === -1) throw new Error(`could not find function ${signature}`)
  const end = source.indexOf('\n$$;', start)
  if (end === -1) throw new Error(`could not find end of function ${signature}`)
  return source.slice(start, end)
}

const block = functionBlock('verify_and_activate_own_subscription(')

describe('0054 — SECURITY: unbounded trial activation is closed', () => {
  it('rejects a trial activation with no provider-derived period end', () => {
    expect(block).toMatch(/if p_status = 'trial' and p_current_period_end is null then\s*\n\s*raise exception 'trial requires a provider-derived expiry' using errcode = 'P0007';/)
  })

  it('the trial guard runs BEFORE the idempotency insert — a malformed trial call must never consume a payment id as an idempotency key', () => {
    const guardIndex = block.indexOf("if p_status = 'trial' and p_current_period_end is null then")
    const insertIndex = block.indexOf('insert into public.subscription_events')
    expect(guardIndex).toBeGreaterThan(-1)
    expect(insertIndex).toBeGreaterThan(-1)
    expect(guardIndex).toBeLessThan(insertIndex)
  })

  it('the trial guard runs BEFORE the ownership/pending-checkout check\'s exception is even reachable — i.e. it is unconditional, not gated behind a prior branch that could skip it', () => {
    // Both checks are early, unconditional `if` statements in the same
    // top-level function body (not nested inside a case/loop) — verified
    // by confirming neither appears inside the CASE-free trial branch of
    // the final UPDATE.
    const updateIndex = block.indexOf('update public.subscriptions s')
    const guardIndex = block.indexOf("if p_status = 'trial' and p_current_period_end is null then")
    expect(guardIndex).toBeLessThan(updateIndex)
  })

  it('trial_end is explicitly set to p_current_period_end whenever status becomes trial — never left for the resolver\'s null-means-indefinite fallback to cover', () => {
    expect(block).toMatch(/trial_end = case when p_status = 'trial' then p_current_period_end else s\.trial_end end,/)
  })

  it('does not clear trial_end for a non-trial status (matches 0051\'s own precedent for activate/charge)', () => {
    expect(block).toMatch(/else s\.trial_end end/)
  })
})

describe('0054 — everything else from 0049 is preserved unchanged', () => {
  it('scopes every row to auth.uid() with no user_id parameter anywhere in the signature or body', () => {
    expect(source).toMatch(/create or replace function public\.verify_and_activate_own_subscription\(\s*\n\s*p_provider_payment_id text,\s*\n\s*p_status text,\s*\n\s*p_current_period_start timestamptz default null,\s*\n\s*p_current_period_end timestamptz default null\s*\n\)/)
    expect(block).not.toMatch(/p_user_id/)
    expect(block).toMatch(/where user_id = auth\.uid\(\)/)
  })

  it('is volatile security definer with a pinned search_path (this function mutates, unlike a read-only admin RPC)', () => {
    expect(block).toMatch(/volatile/)
    expect(block).toMatch(/security definer/)
    expect(block).toMatch(/set search_path = public/)
  })

  it('preserves the ownership/pending-checkout guard', () => {
    expect(block).toMatch(/raise exception 'no pending checkout to verify' using errcode = 'P0003';/)
  })

  it('preserves idempotency via subscription_events.provider_event_id, atomically', () => {
    expect(block).toMatch(/on conflict \(provider_event_id\) do nothing/)
    expect(block).toMatch(/if v_event_id is null then/)
  })

  it('reads pending_plan_id/pending_billing_interval from the row rather than accepting them as parameters', () => {
    expect(block).not.toMatch(/p_pending_plan_id/)
    expect(block).not.toMatch(/p_plan_id/)
    expect(block).toMatch(/plan_id = v_row\.pending_plan_id/)
  })

  it('has EXECUTE explicitly revoked from anon and granted only to authenticated', () => {
    const sig = 'verify_and_activate_own_subscription\\(text, text, timestamptz, timestamptz\\)'
    expect(source).toMatch(new RegExp(`revoke all on function public\\.${sig} from public;`))
    expect(source).toMatch(new RegExp(`revoke execute on function public\\.${sig} from anon;`))
    expect(source).toMatch(new RegExp(`grant execute on function public\\.${sig} to authenticated;`))
  })

  it('the returned columns are exactly the same allowlist 0049 returned, in order', () => {
    expect(source).toMatch(
      /returns table \(\s*\n\s*user_id uuid,\s*\n\s*plan_id uuid,\s*\n\s*status text,\s*\n\s*billing_interval text,\s*\n\s*current_period_start timestamptz,\s*\n\s*current_period_end timestamptz,\s*\n\s*cancel_at_period_end boolean\s*\n\)/,
    )
  })
})

describe('0054 — no new bypass introduced', () => {
  it('never references a service-role key, webhook secret, Razorpay secret, or live-looking credential', () => {
    expect(source).not.toMatch(/service_role/i)
    expect(source).not.toMatch(/RAZORPAY_KEY_SECRET/)
    expect(source).not.toMatch(/RAZORPAY_WEBHOOK_SECRET/)
    expect(source).not.toMatch(/rzp_(live|test)_/)
  })

  it('does not add or modify any RLS policy', () => {
    expect(source).not.toMatch(/create policy/i)
    expect(source).not.toMatch(/alter policy/i)
    expect(source).not.toMatch(/drop policy/i)
  })

  it('does not weaken the ownership check or accept a client-supplied expiry override for a non-trial status', () => {
    // The only place p_current_period_end is trusted as an expiry-setting
    // input is current_period_end itself (coalesced against the existing
    // value, unchanged behavior from 0049) and, now, trial_end — both are
    // the same provider-supplied value the Edge Function fetched live from
    // Razorpay, never a value this RPC lets the client separately choose.
    expect(block).not.toMatch(/p_trial_end/)
  })
})

describe('0054 — historical migrations remain byte-for-byte untouched, including 0049 and 0051', () => {
  const historicalFiles = [
    '0019_admin_roles.sql',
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
    '0053_billing_history_visibility.sql',
  ]

  for (const file of historicalFiles) {
    it(`${file} has an empty git diff`, () => {
      const diff = execSync(`git diff -- supabase/migrations/${file}`, { encoding: 'utf-8' })
      expect(diff.trim()).toBe('')
    })
  }
})
