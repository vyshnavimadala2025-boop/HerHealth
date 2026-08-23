import { describe, expect, it } from 'vitest'
import {
  computeWebhookIdempotencyKey,
  mapRazorpayEventToLifecycleAction,
  mapRazorpayLiveStatusToLifecycleAction,
  parseRazorpayWebhookPayload,
} from './webhookEvents.ts'

describe('mapRazorpayEventToLifecycleAction — filters to recognized subscription events only', () => {
  it('maps every documented subscription lifecycle event', () => {
    expect(mapRazorpayEventToLifecycleAction('subscription.authenticated')).toBe('trial')
    expect(mapRazorpayEventToLifecycleAction('subscription.activated')).toBe('activate')
    expect(mapRazorpayEventToLifecycleAction('subscription.charged')).toBe('charge')
    expect(mapRazorpayEventToLifecycleAction('subscription.pending')).toBe('mark_past_due')
    expect(mapRazorpayEventToLifecycleAction('subscription.halted')).toBe('mark_past_due')
    expect(mapRazorpayEventToLifecycleAction('subscription.cancelled')).toBe('cancel')
    expect(mapRazorpayEventToLifecycleAction('subscription.completed')).toBe('expire')
  })

  it('STOPPED (Step 17): paused/resumed/updated map to audit_only, not a status mutation', () => {
    expect(mapRazorpayEventToLifecycleAction('subscription.paused')).toBe('audit_only')
    expect(mapRazorpayEventToLifecycleAction('subscription.resumed')).toBe('audit_only')
    expect(mapRazorpayEventToLifecycleAction('subscription.updated')).toBe('audit_only')
  })

  it('returns null for unrelated/unrecognized events (e.g. payment.captured, order.paid)', () => {
    expect(mapRazorpayEventToLifecycleAction('payment.captured')).toBeNull()
    expect(mapRazorpayEventToLifecycleAction('order.paid')).toBeNull()
    expect(mapRazorpayEventToLifecycleAction('refund.created')).toBeNull()
    expect(mapRazorpayEventToLifecycleAction('some.future.event')).toBeNull()
  })
})

describe('mapRazorpayLiveStatusToLifecycleAction — Steps 12 & 18: the actual mutation source of truth', () => {
  it('maps every documented Razorpay subscription status', () => {
    expect(mapRazorpayLiveStatusToLifecycleAction('active')).toBe('activate')
    expect(mapRazorpayLiveStatusToLifecycleAction('pending')).toBe('mark_past_due')
    expect(mapRazorpayLiveStatusToLifecycleAction('halted')).toBe('mark_past_due')
    expect(mapRazorpayLiveStatusToLifecycleAction('cancelled')).toBe('cancel')
    expect(mapRazorpayLiveStatusToLifecycleAction('completed')).toBe('expire')
    expect(mapRazorpayLiveStatusToLifecycleAction('expired')).toBe('expire')
  })

  it('SECURITY REMEDIATION: authenticated maps to audit_only, NOT trial — no provider-derived expiry is available yet, so this must never grant unbounded trial access', () => {
    expect(mapRazorpayLiveStatusToLifecycleAction('authenticated')).toBe('audit_only')
  })

  it('paused/created live statuses are audit_only, same STOP as the event mapping', () => {
    expect(mapRazorpayLiveStatusToLifecycleAction('paused')).toBe('audit_only')
    expect(mapRazorpayLiveStatusToLifecycleAction('created')).toBe('audit_only')
  })

  it('an unrecognized live status is treated as audit_only (fail safe), never guessed as an access-granting action', () => {
    expect(mapRazorpayLiveStatusToLifecycleAction('some_future_status')).toBe('audit_only')
  })

  it('SECURITY/ORDERING: a stale subscription.pending event delivered AFTER a real charge succeeded results in mark_past_due only if the LIVE status still says so — this function only ever sees the live status, never the stale event, so it cannot itself downgrade a fresher state', () => {
    // The out-of-order protection lives in index.ts's design (always
    // live-fetch, never trust the event's own payload for the mutation
    // decision) — this test documents the guarantee at the unit this
    // function actually controls: given the CURRENT live status is
    // 'active' (i.e. a later charge already succeeded), the action is
    // 'activate', never 'mark_past_due', regardless of which webhook
    // event triggered the check.
    expect(mapRazorpayLiveStatusToLifecycleAction('active')).toBe('activate')
  })
})

describe('parseRazorpayWebhookPayload', () => {
  function payload(event: string, extra: Record<string, unknown> = {}) {
    return JSON.stringify({
      entity: 'event',
      account_id: 'acc_fake',
      event,
      contains: ['subscription'],
      payload: extra,
      created_at: 1700000000,
    })
  }

  it('extracts event + subscription entity id from a subscription.activated-shaped payload', () => {
    const body = payload('subscription.activated', { subscription: { entity: { id: 'sub_123', status: 'active' } } })
    const result = parseRazorpayWebhookPayload(body)
    expect(result).toEqual({ event: 'subscription.activated', providerSubscriptionId: 'sub_123', providerPaymentId: null })
  })

  it('extracts both subscription and payment entity ids from a subscription.charged-shaped payload', () => {
    const body = payload('subscription.charged', {
      subscription: { entity: { id: 'sub_123', status: 'active' } },
      payment: { entity: { id: 'pay_456', status: 'captured' } },
    })
    const result = parseRazorpayWebhookPayload(body)
    expect(result).toEqual({ event: 'subscription.charged', providerSubscriptionId: 'sub_123', providerPaymentId: 'pay_456' })
  })

  it('returns providerSubscriptionId: null when the subscription entity is absent (e.g. a payment-only event)', () => {
    const body = payload('payment.captured', { payment: { entity: { id: 'pay_789' } } })
    const result = parseRazorpayWebhookPayload(body)
    expect(result?.providerSubscriptionId).toBeNull()
    expect(result?.providerPaymentId).toBe('pay_789')
  })

  it('returns null for invalid JSON', () => {
    expect(parseRazorpayWebhookPayload('not { valid json')).toBeNull()
  })

  it('returns null for valid JSON missing the required "event" field', () => {
    expect(parseRazorpayWebhookPayload(JSON.stringify({ payload: {} }))).toBeNull()
  })

  it('returns null for a non-object JSON body (e.g. a bare string or number)', () => {
    expect(parseRazorpayWebhookPayload('"just a string"')).toBeNull()
    expect(parseRazorpayWebhookPayload('42')).toBeNull()
  })
})

describe('computeWebhookIdempotencyKey', () => {
  it('is deterministic — the same raw body always produces the same key', async () => {
    const body = '{"event":"subscription.activated"}'
    const a = await computeWebhookIdempotencyKey(body)
    const b = await computeWebhookIdempotencyKey(body)
    expect(a).toBe(b)
    expect(a).toMatch(/^[0-9a-f]{64}$/)
  })

  it('a byte-different body (even whitespace) produces a different key', async () => {
    const a = await computeWebhookIdempotencyKey('{"event":"subscription.activated"}')
    const b = await computeWebhookIdempotencyKey('{"event": "subscription.activated"}')
    expect(a).not.toBe(b)
  })
})
