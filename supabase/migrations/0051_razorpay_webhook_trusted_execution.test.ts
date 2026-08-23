import { execSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

/**
 * Structural / source-scan tests for this migration — same constraint as
 * every other migration test in this project (no local Postgres available
 * here). This file specifically proves the Stage 6D CRITICAL finding
 * (anon-grantable self-renewal bypass) is actually closed, not just
 * renamed, and that the MEDIUM finding (unbounded trial) is closed too.
 */

const source = readFileSync(new URL('./0051_razorpay_webhook_trusted_execution.sql', import.meta.url), 'utf-8')

function functionBlock(signature: string): string {
  const marker = `create or replace function public.${signature}`
  const start = source.indexOf(marker)
  if (start === -1) throw new Error(`could not find function ${signature}`)
  const end = source.indexOf('\n$$;', start)
  if (end === -1) throw new Error(`could not find end of function ${signature}`)
  return source.slice(start, end)
}

const SIG = 'apply_verified_razorpay_subscription_event\\(text, text, text, text, text, timestamptz, timestamptz\\)'
const block = functionBlock('apply_verified_razorpay_subscription_event(')

describe('0051 — CRITICAL FIX: anon can no longer execute the lifecycle mutation', () => {
  it('explicitly revokes execute from anon (not merely omitted)', () => {
    expect(source).toMatch(new RegExp(`revoke execute on function public\\.${SIG} from anon;`))
  })

  it('explicitly revokes execute from authenticated too — a normal logged-in user cannot call it either', () => {
    expect(source).toMatch(new RegExp(`revoke execute on function public\\.${SIG} from authenticated;`))
  })

  it('revokes from public as a baseline', () => {
    expect(source).toMatch(new RegExp(`revoke all on function public\\.${SIG} from public;`))
  })

  it('grants execute ONLY to service_role', () => {
    expect(source).toMatch(new RegExp(`grant execute on function public\\.${SIG} to service_role;`))
    // No grant to any other role appears anywhere in this file.
    const grantLines = source.split('\n').filter((line) => /^grant execute/.test(line.trim()))
    expect(grantLines).toHaveLength(1)
    expect(grantLines[0]).toContain('to service_role;')
  })

  it('the REVOKE statements appear in the file — a GRANT to service_role alone, without the REVOKEs, would not have been sufficient if anon/authenticated grants had persisted from 0050', () => {
    const revokeAnonIndex = source.indexOf(`revoke execute on function public.apply_verified_razorpay_subscription_event(text, text, text, text, text, timestamptz, timestamptz) from anon;`)
    const grantServiceRoleIndex = source.indexOf(`grant execute on function public.apply_verified_razorpay_subscription_event(text, text, text, text, text, timestamptz, timestamptz) to service_role;`)
    expect(revokeAnonIndex).toBeGreaterThan(-1)
    expect(grantServiceRoleIndex).toBeGreaterThan(revokeAnonIndex)
  })
})

describe('0051 — security definer, no ownership/search_path weakening', () => {
  it('remains security definer with a pinned search_path', () => {
    expect(block).toMatch(/security definer/)
    expect(block).toMatch(/set search_path = public/)
  })

  it('does not introduce a new wrapper function or change the function name', () => {
    const matches = [...source.matchAll(/create or replace function public\.(\w+)/g)].map((m) => m[1])
    expect(matches).toEqual(['apply_verified_razorpay_subscription_event'])
  })
})

describe('0051 — MEDIUM FIX: trial can no longer grant unbounded access', () => {
  it('rejects a trial action with no provider-derived period end, before touching any row', () => {
    expect(block).toMatch(/if p_lifecycle_action = 'trial' and p_current_period_end is null then/)
    expect(block).toMatch(/trial requires a provider-derived expiry/)
  })

  it('the trial rejection check happens before the ownership lookup and the idempotency insert', () => {
    const rejectionIndex = block.indexOf("if p_lifecycle_action = 'trial'")
    const ownershipIndex = block.indexOf('select s.user_id into v_user_id')
    const insertIndex = block.indexOf('insert into public.subscription_events')
    expect(rejectionIndex).toBeGreaterThan(-1)
    expect(rejectionIndex).toBeLessThan(ownershipIndex)
    expect(rejectionIndex).toBeLessThan(insertIndex)
  })

  it('sets trial_end explicitly when the trial action is applied', () => {
    const trialBranch = block.slice(block.indexOf("when 'trial' then"), block.indexOf("when 'charge' then"))
    expect(trialBranch).toMatch(/trial_end = p_current_period_end/)
  })
})

describe('0051 — unrelated behavior preserved unchanged from 0050', () => {
  it('never touches plan_id anywhere in this function', () => {
    expect(block).not.toMatch(/p_plan_id/)
    expect(block).not.toMatch(/plan_id\s*=/)
  })

  it('idempotency via subscription_events.provider_event_id is unchanged (atomic insert + on conflict do nothing)', () => {
    expect(block).toMatch(/on conflict \(provider_event_id\) do nothing/)
    expect(block).toMatch(/if v_event_id is null then/)
  })

  it('ownership is still resolved via provider_subscription_id, never a user_id parameter', () => {
    expect(block).toMatch(/select s\.user_id into v_user_id from public\.subscriptions s where s\.provider_subscription_id = p_provider_subscription_id;/)
    expect(block).not.toMatch(/p_user_id/)
  })

  it('cancel/expire/mark_past_due/audit_only branches are unchanged in shape from 0050', () => {
    expect(block).toMatch(/status = 'cancelled'/)
    expect(block).toMatch(/status = 'expired'/)
    expect(block).toMatch(/status = 'past_due'/)
  })
})

describe('0051 — no destructive statements, no RLS changes, no Vault/service-role-secret storage', () => {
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

  it('does not introduce Supabase Vault or store any secret value in the database', () => {
    expect(source).not.toMatch(/vault\./i)
    expect(source).not.toMatch(/rzp_(live|test)_/)
  })
})

describe('0051 — historical migrations, including 0050 itself, remain byte-for-byte untouched', () => {
  const historicalFiles = [
    '0042_subscriptions.sql',
    '0043_subscriptions_plan_model.sql',
    '0044_subscriptions_plan_uuid_conversion.sql',
    '0045_admin_plan_management.sql',
    '0046_subscription_security_boundary.sql',
    '0047_razorpay_provider_foundation.sql',
    '0048_razorpay_payment_verification.sql',
    '0049_razorpay_verification_correction.sql',
    '0050_razorpay_webhook_lifecycle.sql',
  ]

  for (const file of historicalFiles) {
    it(`${file} has an empty git diff`, () => {
      const diff = execSync(`git diff -- supabase/migrations/${file}`, { encoding: 'utf-8' })
      expect(diff.trim()).toBe('')
    })
  }
})
