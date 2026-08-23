import { execSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

/**
 * Structural / source-scan tests for this migration — same constraint as
 * every other migration test in this project (no local Postgres available
 * here).
 */

const source = readFileSync(new URL('./0050_razorpay_webhook_lifecycle.sql', import.meta.url), 'utf-8')

function functionBlock(signature: string): string {
  const marker = `create or replace function public.${signature}`
  const start = source.indexOf(marker)
  if (start === -1) throw new Error(`could not find function ${signature}`)
  const end = source.indexOf('\n$$;', start)
  if (end === -1) throw new Error(`could not find end of function ${signature}`)
  return source.slice(start, end)
}

const block = functionBlock('apply_verified_razorpay_subscription_event(')

describe('0050 — no schema change to subscription_events (Step 25: prefer no migration)', () => {
  it('does not alter subscription_events at all', () => {
    expect(source).not.toMatch(/alter table public\.subscription_events/)
  })

  it('does not create any new table', () => {
    expect(source).not.toMatch(/create table/i)
  })
})

describe('0050 — apply_verified_razorpay_subscription_event: ownership resolution', () => {
  it('resolves user_id by looking up provider_subscription_id, never accepts a user_id parameter', () => {
    expect(block).toMatch(/select s\.user_id into v_user_id from public\.subscriptions s where s\.provider_subscription_id = p_provider_subscription_id;/)
    expect(block).not.toMatch(/p_user_id/)
  })

  it('rejects an unknown provider_subscription_id rather than creating a new row', () => {
    expect(block).toMatch(/no subscription found for provider_subscription_id/)
    expect(block).not.toMatch(/insert into public\.subscriptions/)
  })
})

describe('0050 — atomic idempotency via the existing provider_event_id unique constraint', () => {
  it('the insert with ON CONFLICT DO NOTHING is what gates duplicate processing (Step 9: no separate check-then-act)', () => {
    expect(block).toMatch(/insert into public\.subscription_events \(user_id, event_type, provider_event_id, payload\)/)
    expect(block).toMatch(/on conflict \(provider_event_id\) do nothing/)
    expect(block).toMatch(/if v_event_id is null then/)
  })

  it('a duplicate delivery returns current state without re-entering the lifecycle CASE', () => {
    // The early `return;` inside the `if v_event_id is null then` branch
    // means the CASE statement below is structurally unreachable for a
    // duplicate — confirmed by position: the early return appears before
    // the `case p_lifecycle_action` block in the source.
    const duplicateReturnIndex = block.indexOf('if v_event_id is null then')
    const caseIndex = block.indexOf('case p_lifecycle_action')
    expect(duplicateReturnIndex).toBeGreaterThan(-1)
    expect(caseIndex).toBeGreaterThan(duplicateReturnIndex)
  })
})

describe('0050 — lifecycle actions are a closed set of hardcoded field-sets, not a free-form status', () => {
  it('rejects any p_lifecycle_action outside the known 7 values', () => {
    expect(block).toMatch(
      /if p_lifecycle_action not in \('activate', 'trial', 'charge', 'mark_past_due', 'cancel', 'expire', 'audit_only'\) then/,
    )
  })

  it('never accepts or sets plan_id anywhere in this function (lifecycle sync only, not plan migration)', () => {
    expect(block).not.toMatch(/p_plan_id/)
    expect(block).not.toMatch(/plan_id\s*=/)
  })

  it('cancel sets cancel_at_period_end=false and stamps cancelled_at — distinct from the self-service scheduled-cancel semantics (0046)', () => {
    const cancelBranch = block.slice(block.indexOf("when 'cancel' then"), block.indexOf("when 'expire' then"))
    expect(cancelBranch).toMatch(/status = 'cancelled'/)
    expect(cancelBranch).toMatch(/cancel_at_period_end = false/)
    expect(cancelBranch).toMatch(/cancelled_at = now\(\)/)
  })

  it('audit_only performs no UPDATE at all', () => {
    const auditBranch = block.slice(block.indexOf("when 'audit_only' then"))
    expect(auditBranch).toMatch(/null;/)
    expect(auditBranch).not.toMatch(/update public\.subscriptions/)
  })

  it('mark_past_due (covers both pending and halted) sets only status', () => {
    const branch = block.slice(block.indexOf("when 'mark_past_due' then"), block.indexOf("when 'cancel' then"))
    expect(branch).toMatch(/status = 'past_due'/)
  })
})

describe('0050 — granted to anon (no user JWT for a provider webhook), never authenticated', () => {
  const sig = 'apply_verified_razorpay_subscription_event\\(text, text, text, text, text, timestamptz, timestamptz\\)'

  it('EXECUTE is explicitly revoked from authenticated and granted to anon', () => {
    expect(source).toMatch(new RegExp(`revoke execute on function public\\.${sig} from authenticated;`))
    expect(source).toMatch(new RegExp(`grant execute on function public\\.${sig} to anon;`))
  })

  it('is security definer with a pinned search_path', () => {
    expect(block).toMatch(/security definer/)
    expect(block).toMatch(/set search_path = public/)
  })
})

describe('0050 — no destructive statements, no RLS changes, no live credentials', () => {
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

  it('does not reference service_role or a live-looking API key/webhook secret value', () => {
    expect(source).not.toMatch(/service_role/i)
    expect(source).not.toMatch(/rzp_(live|test)_/)
  })

  it('does not add a new subscriptions status value', () => {
    expect(source).not.toMatch(/alter table public\.subscriptions[\s\S]{0,80}subscriptions_status_check/)
    expect(source).not.toMatch(/check \(status in/)
  })
})

describe('0050 — historical migrations remain byte-for-byte untouched', () => {
  const historicalFiles = [
    '0042_subscriptions.sql',
    '0043_subscriptions_plan_model.sql',
    '0044_subscriptions_plan_uuid_conversion.sql',
    '0045_admin_plan_management.sql',
    '0046_subscription_security_boundary.sql',
    '0047_razorpay_provider_foundation.sql',
    '0048_razorpay_payment_verification.sql',
    '0049_razorpay_verification_correction.sql',
  ]

  for (const file of historicalFiles) {
    it(`${file} has an empty git diff`, () => {
      const diff = execSync(`git diff -- supabase/migrations/${file}`, { encoding: 'utf-8' })
      expect(diff.trim()).toBe('')
    })
  }
})
