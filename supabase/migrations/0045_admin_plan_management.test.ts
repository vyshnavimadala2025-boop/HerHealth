import { execSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

/**
 * Structural / source-scan tests for this migration — same constraint as
 * every other migration test in this project (no local Postgres available
 * here).
 */

const source = readFileSync(new URL('./0045_admin_plan_management.sql', import.meta.url), 'utf-8')

function functionBlock(signature: string): string {
  const marker = `create or replace function public.${signature}`
  const start = source.indexOf(marker)
  if (start === -1) throw new Error(`could not find function ${signature}`)
  const end = source.indexOf('\n$$;', start)
  if (end === -1) throw new Error(`could not find end of function ${signature}`)
  return source.slice(start, end)
}

describe('0045 — Part 1: additive schema extensions', () => {
  it('adds plans.trial_days as a nullable integer column', () => {
    expect(source).toMatch(/alter table public\.plans\s*\n\s*add column if not exists trial_days integer;/)
  })

  it('constrains trial_days to null or >= 0', () => {
    expect(source).toMatch(/constraint plans_trial_days_check\s*\n\s*check \(trial_days is null or trial_days >= 0\)/)
  })

  it('does NOT add a billing_interval column to plans (deliberate deviation, documented in the header)', () => {
    expect(source).not.toMatch(/add column if not exists billing_interval/)
    expect(source).not.toMatch(/plans\.billing_interval/)
  })

  it('adds a non-empty, length-capped name constraint', () => {
    expect(source).toMatch(/constraint plans_name_check\s*\n\s*check \(char_length\(btrim\(name\)\) > 0 and char_length\(name\) <= 100\)/)
  })

  it('adds a length-capped description constraint', () => {
    expect(source).toMatch(/constraint plans_description_check\s*\n\s*check \(description is null or char_length\(description\) <= 500\)/)
  })

  it('restricts currency to exactly USD (the only value ever used in this codebase), not an invented multi-currency list', () => {
    expect(source).toMatch(/constraint plans_currency_check\s*\n\s*check \(currency = 'USD'\)/)
  })

  it('uses the established drop-constraint-if-exists-then-add idiom for every new constraint (safe to re-run)', () => {
    const constraintNames = ['plans_trial_days_check', 'plans_name_check', 'plans_description_check', 'plans_currency_check']
    for (const name of constraintNames) {
      expect(source).toMatch(new RegExp(`drop constraint if exists ${name};`))
    }
  })
})

describe('0045 — every RPC exists and is admin-gated', () => {
  const rpcs = [
    'admin_list_plans()',
    'admin_create_plan(text, text, text, numeric, numeric, text, integer, integer, boolean)',
    'admin_update_plan(uuid, text, text, text, numeric, numeric, text, integer, integer)',
    'admin_set_plan_active(uuid, boolean)',
    'admin_upsert_plan_entitlement(uuid, uuid, boolean, integer)',
  ]

  it('all five RPCs are defined', () => {
    for (const rpc of rpcs) {
      const name = rpc.split('(')[0]
      expect(source).toMatch(new RegExp(`create or replace function public\\.${name}\\(`))
    }
  })

  it('every RPC checks public.is_admin() before touching any input', () => {
    const signatures = [
      'admin_list_plans()',
      'admin_create_plan(',
      'admin_update_plan(',
      'admin_set_plan_active(',
      'admin_upsert_plan_entitlement(',
    ]
    for (const sig of signatures) {
      const block = functionBlock(sig)
      const bodyStart = block.indexOf('begin')
      const isAdminCheckIndex = block.indexOf('if not public.is_admin() then')
      expect(isAdminCheckIndex).toBeGreaterThan(bodyStart)
      // The is_admin() check must be the first real statement in the body —
      // nothing else runs before it.
      const betweenBeginAndCheck = block.slice(bodyStart + 'begin'.length, isAdminCheckIndex).trim()
      expect(betweenBeginAndCheck).toBe('')
    }
  })

  it('every RPC is security definer with a pinned search_path', () => {
    for (const rpc of rpcs) {
      const name = rpc.split('(')[0]
      const block = functionBlock(`${name}(`)
      expect(block).toMatch(/security definer/)
      expect(block).toMatch(/set search_path = public/)
    }
  })

  it('every RPC has EXECUTE explicitly revoked from anon and granted only to authenticated', () => {
    for (const rpc of rpcs) {
      expect(source).toMatch(new RegExp(`revoke execute on function public\\.${rpc.replace(/[()]/g, (m) => `\\${m}`)} from anon;`))
      expect(source).toMatch(new RegExp(`grant execute on function public\\.${rpc.replace(/[()]/g, (m) => `\\${m}`)} to authenticated;`))
    }
  })
})

describe('0045 — admin_create_plan (new admin-INSERT territory, reviewed explicitly)', () => {
  const block = functionBlock('admin_create_plan(')

  it('inserts into plans with the caller-supplied fields, relying on table constraints for validation', () => {
    expect(block).toMatch(/insert into public\.plans \(/)
    expect(block).toMatch(/name, slug, description, monthly_price, yearly_price, currency, trial_days, display_order, is_active/)
  })

  it('does not contain its own duplicate slug/price/currency validation logic (delegates entirely to table constraints)', () => {
    expect(block).not.toMatch(/raise exception 'invalid/i)
    expect(block).not.toMatch(/if p_slug/i)
    expect(block).not.toMatch(/if p_monthly_price/i)
  })
})

describe('0045 — admin_update_plan does not touch is_active or plan_entitlements', () => {
  const block = functionBlock('admin_update_plan(')

  it('updates only plan-definition fields', () => {
    expect(block).toMatch(/update public\.plans/)
    expect(block).not.toMatch(/is_active = /)
    expect(block).not.toMatch(/plan_entitlements/)
  })
})

describe('0045 — admin_set_plan_active touches ONLY is_active, never subscriptions', () => {
  const block = functionBlock('admin_set_plan_active(')

  it('sets only is_active, on the plans table', () => {
    expect(block).toMatch(/update public\.plans\s*\n\s*set is_active = p_is_active/)
  })

  it('never references public.subscriptions, and performs no delete of any kind', () => {
    expect(block).not.toMatch(/public\.subscriptions/)
    expect(block).not.toMatch(/delete from/i)
  })
})

describe('0045 — admin_upsert_plan_entitlement uses the existing unique constraint as the upsert target', () => {
  const block = functionBlock('admin_upsert_plan_entitlement(')

  it('upserts against plan_entitlements using ON CONFLICT (plan_id, feature_id)', () => {
    expect(block).toMatch(/insert into public\.plan_entitlements \(plan_id, feature_id, enabled, limit_value\)/)
    expect(block).toMatch(/on conflict \(plan_id, feature_id\) do update/)
  })

  it('updates enabled and limit_value only', () => {
    expect(block).toMatch(/set enabled = excluded\.enabled,\s*\n\s*limit_value = excluded\.limit_value/)
  })
})

describe('0045 — no destructive statements, no service-role, no seed data, no payment code', () => {
  it('contains no DROP TABLE, DELETE, or TRUNCATE anywhere', () => {
    expect(source).not.toMatch(/drop table/i)
    expect(source).not.toMatch(/\btruncate\b/i)
    expect(source).not.toMatch(/delete from/i)
  })

  it('never references service_role, razorpay, checkout, or webhook', () => {
    expect(source).not.toMatch(/service_role/i)
    expect(source).not.toMatch(/razorpay/i)
    expect(source).not.toMatch(/checkout/i)
    expect(source).not.toMatch(/webhook/i)
  })

  it('contains no top-level seed INSERT (only INSERTs inside RPC bodies, which are code, not data)', () => {
    // Every literal "insert into" in this file must be inside one of the
    // five function bodies defined above, not a bare top-level statement:
    // one in admin_create_plan (into plans), one in
    // admin_upsert_plan_entitlement (into plan_entitlements) — none elsewhere.
    const insertMatches = [...source.matchAll(/insert into/gi)]
    expect(insertMatches.length).toBe(2)
    expect(functionBlock('admin_create_plan(')).toMatch(/insert into public\.plans/)
    expect(functionBlock('admin_upsert_plan_entitlement(')).toMatch(/insert into public\.plan_entitlements/)
  })

  it('does not modify RLS on any table (no CREATE POLICY / ALTER POLICY / DROP POLICY anywhere)', () => {
    expect(source).not.toMatch(/create policy/i)
    expect(source).not.toMatch(/alter policy/i)
    expect(source).not.toMatch(/drop policy/i)
  })
})

describe('0045 — historical migrations remain byte-for-byte untouched', () => {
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
})
