import { describe, expect, it } from 'vitest'
import {
  ORDER_STATUSES,
  ORDER_TRANSITIONS,
  TERMINAL_STATUSES,
  buildTimeline,
  canTransition,
  isExceptionStatus,
  type OrderStatus,
} from './orderStatus'
import { describeBenefit, type BenefitState } from './entitlement'
import {
  EMPTY_PREFERENCES,
  PREFERENCE_TEXT_LIMIT,
  normalisePreferences,
  preferenceSteps,
  resolvePackageSlug,
} from './preferences'

describe('order state machine', () => {
  it('follows the documented lifecycle (doc 06 §4.2)', () => {
    expect(canTransition('order_created', 'processing')).toBe(true)
    expect(canTransition('processing', 'packed')).toBe(true)
    expect(canTransition('packed', 'dispatched')).toBe(true)
    expect(canTransition('dispatched', 'delivered')).toBe(true)
    expect(canTransition('failed', 'dispatched')).toBe(true) // re-attempt
    expect(canTransition('delivered', 'replacement_required')).toBe(true)
  })

  it('rejects skips and reversals', () => {
    expect(canTransition('order_created', 'dispatched')).toBe(false)
    expect(canTransition('order_created', 'delivered')).toBe(false)
    expect(canTransition('delivered', 'processing')).toBe(false)
    expect(canTransition('dispatched', 'cancelled')).toBe(false) // can't cancel what has shipped
    expect(canTransition('refunded', 'order_created')).toBe(false)
  })

  it('only references known statuses, and closes replacements and refunds', () => {
    for (const from of ORDER_STATUSES) {
      for (const to of ORDER_TRANSITIONS[from]) expect(ORDER_STATUSES).toContain(to)
    }
    expect([...TERMINAL_STATUSES].sort()).toEqual(['refunded', 'replacement_required'])
  })

  it('every status is reachable from order_created', () => {
    const seen = new Set<OrderStatus>(['order_created'])
    const queue: OrderStatus[] = ['order_created']
    while (queue.length) {
      for (const next of ORDER_TRANSITIONS[queue.shift()!]) {
        if (!seen.has(next)) {
          seen.add(next)
          queue.push(next)
        }
      }
    }
    expect(seen.size).toBe(ORDER_STATUSES.length)
  })
})

describe('member timeline', () => {
  it('marks only recorded steps, never inventing progress or dates', () => {
    const { steps, exception } = buildTimeline([{ toStatus: 'order_created', occurredAt: '2027-01-02T10:00:00Z' }])
    expect(steps.map((s) => s.state)).toEqual(['current', 'upcoming', 'upcoming', 'upcoming'])
    expect(steps[0].occurredAt).toBe('2027-01-02T10:00:00Z')
    expect(steps.slice(1).every((s) => s.occurredAt === undefined)).toBe(true)
    expect(exception).toBeNull()
  })

  it('treats packed as processing and sorts events by time', () => {
    const { steps } = buildTimeline([
      { toStatus: 'packed', occurredAt: '2027-01-03T09:00:00Z' },
      { toStatus: 'order_created', occurredAt: '2027-01-02T10:00:00Z' },
    ])
    expect(steps.map((s) => s.state)).toEqual(['done', 'current', 'upcoming', 'upcoming'])
    expect(steps[1].occurredAt).toBe('2027-01-03T09:00:00Z')
  })

  it('completes on delivery and surfaces a later exception separately', () => {
    const delivered = buildTimeline([
      { toStatus: 'order_created', occurredAt: '2027-01-01T00:00:00Z' },
      { toStatus: 'processing', occurredAt: '2027-01-02T00:00:00Z' },
      { toStatus: 'dispatched', occurredAt: '2027-01-03T00:00:00Z' },
      { toStatus: 'delivered', occurredAt: '2027-01-05T00:00:00Z' },
    ])
    expect(delivered.steps.every((s) => s.state === 'done')).toBe(true)

    const failed = buildTimeline([
      { toStatus: 'order_created', occurredAt: '2027-01-01T00:00:00Z' },
      { toStatus: 'dispatched', occurredAt: '2027-01-03T00:00:00Z' },
      { toStatus: 'failed', occurredAt: '2027-01-04T00:00:00Z' },
    ])
    expect(failed.exception?.toStatus).toBe('failed')
    expect(isExceptionStatus('failed')).toBe(true)
    expect(isExceptionStatus('dispatched')).toBe(false)
  })
})

describe('benefit copy', () => {
  const fmt = (iso: string) => iso.slice(0, 10)

  it('offers Claim only for an available entitlement', () => {
    const states: BenefitState[] = [
      { kind: 'not_eligible' },
      { kind: 'eligible_pending' },
      { kind: 'available', packageName: 'Comfort CareBox', periodStart: '2027-01-01' },
      { kind: 'claimed', claimedAt: '2027-01-02', orderRef: 'CB-EXAMPLE', orderStatus: 'processing' },
      { kind: 'expired' },
      { kind: 'cancelled' },
      { kind: 'revoked' },
      { kind: 'error' },
    ]
    const claimable = states.filter((s) => describeBenefit(s, fmt).action === 'claim').map((s) => s.kind)
    expect(claimable).toEqual(['available'])
  })

  it('fails closed when eligibility cannot be verified', () => {
    expect(describeBenefit({ kind: 'error' }, fmt)).toEqual({
      title: "We couldn't check your CareBox benefit",
      body: 'Please try again in a moment.',
      action: null,
    })
  })

  it('mentions a claim deadline only when one exists', () => {
    const base = { kind: 'available' as const, packageName: 'Mini CareBox', periodStart: '2027-01-01T00:00:00Z' }
    expect(describeBenefit(base, fmt).body).not.toMatch(/Claim by/)
    expect(describeBenefit({ ...base, claimDeadline: '2027-01-31T00:00:00Z' }, fmt).body).toMatch(/Claim by 2027-01-31/)
  })
})

describe('preferences', () => {
  it('treats an untouched form as valid (everything optional)', () => {
    expect(normalisePreferences(EMPTY_PREFERENCES)).toEqual(EMPTY_PREFERENCES)
  })

  it('clears every menstrual answer when the member prefers none', () => {
    const out = normalisePreferences({
      ...EMPTY_PREFERENCES,
      wantsMenstrualProducts: false,
      menstrualProductTypes: ['pads'],
      padSize: 'large',
      packType: 'night',
    })
    expect(out.menstrualProductTypes).toEqual([])
    expect(out.padSize).toBeNull()
    expect(out.packType).toBeNull()
  })

  it('drops pad size and pack type when pads are not chosen', () => {
    const out = normalisePreferences({ ...EMPTY_PREFERENCES, menstrualProductTypes: ['liners'], padSize: 'large', packType: 'day' })
    expect(out.padSize).toBeNull()
    expect(out.packType).toBeNull()
  })

  it('trims and limits free text, and de-duplicates choices', () => {
    const out = normalisePreferences({
      ...EMPTY_PREFERENCES,
      foodExclusions: ['nuts', 'nuts'],
      foodExclusionsOther: `  ${'x'.repeat(500)}  `,
    })
    expect(out.foodExclusions).toEqual(['nuts'])
    expect(out.foodExclusionsOther.length).toBe(PREFERENCE_TEXT_LIMIT)
  })

  it('resolves to the Wellness box for "no menstrual products", otherwise the entitled tier', () => {
    expect(resolvePackageSlug({ ...EMPTY_PREFERENCES, wantsMenstrualProducts: false }, 'signature')).toBe('wellness')
    expect(resolvePackageSlug({ ...EMPTY_PREFERENCES, wantsMenstrualProducts: true }, 'signature')).toBe('signature')
    expect(resolvePackageSlug(EMPTY_PREFERENCES, 'mini')).toBe('mini')
  })

  it('skips the menstrual step for a Wellness box', () => {
    expect(preferenceSteps(EMPTY_PREFERENCES)).toContain('menstrual')
    expect(preferenceSteps({ ...EMPTY_PREFERENCES, wantsMenstrualProducts: false })).not.toContain('menstrual')
  })
})
