import { beforeEach, describe, expect, it, vi } from 'vitest'
import {
  computeRazorpayHmacHex,
  createRazorpaySubscription,
  fetchRazorpaySubscription,
  mapRazorpayHttpStatus,
  mapRazorpaySubscriptionStatus,
  parseRazorpayLiveSubscriptionResponse,
  parseRazorpaySubscriptionResponse,
  RazorpayProviderError,
  resolvePlanEligibility,
  verifyRazorpaySignature,
  type EligiblePlanRow,
} from './razorpayClient.ts'

/**
 * All responses are synthetic fixtures — no network request is made, no
 * Razorpay account or key is used or required. Same pattern as
 * visual-insight-process/provider/grokAdapter.test.ts.
 */

const fetchSpy = vi.spyOn(globalThis, 'fetch').mockImplementation(async () => {
  throw new Error('Unexpected real network call attempted in tests — no test should ever reach this.')
})

beforeEach(() => {
  fetchSpy.mockClear()
})

function fakeFetchResponse(status: number, body: unknown): Response {
  return {
    ok: status >= 200 && status < 300,
    status,
    json: async () => body,
  } as Response
}

const ACTIVE_PLAN: EligiblePlanRow = {
  id: 'plan-uuid-1',
  slug: 'premium',
  isActive: true,
  providerPlanIdMonthly: 'plan_monthly_1',
  providerPlanIdYearly: 'plan_yearly_1',
}

describe('resolvePlanEligibility — server-side plan validation (Step 14)', () => {
  it('eligible: active plan with a provider mapping for the requested interval', () => {
    expect(resolvePlanEligibility(ACTIVE_PLAN, 'monthly')).toEqual({ eligible: true, providerPlanId: 'plan_monthly_1' })
    expect(resolvePlanEligibility(ACTIVE_PLAN, 'yearly')).toEqual({ eligible: true, providerPlanId: 'plan_yearly_1' })
  })

  it('rejects a missing plan (plan_not_found)', () => {
    expect(resolvePlanEligibility(null, 'monthly')).toEqual({ eligible: false, reason: 'plan_not_found' })
  })

  it('rejects the free plan — free never goes through Razorpay (plan_free)', () => {
    expect(resolvePlanEligibility({ ...ACTIVE_PLAN, slug: 'free' }, 'monthly')).toEqual({
      eligible: false,
      reason: 'plan_free',
    })
  })

  it('SECURITY: rejects an inactive plan even if it has a valid provider mapping (plan_inactive)', () => {
    expect(resolvePlanEligibility({ ...ACTIVE_PLAN, isActive: false }, 'monthly')).toEqual({
      eligible: false,
      reason: 'plan_inactive',
    })
  })

  it('rejects when the requested interval has no provider mapping configured (provider_mapping_missing)', () => {
    expect(resolvePlanEligibility({ ...ACTIVE_PLAN, providerPlanIdMonthly: null }, 'monthly')).toEqual({
      eligible: false,
      reason: 'provider_mapping_missing',
    })
    expect(resolvePlanEligibility({ ...ACTIVE_PLAN, providerPlanIdYearly: null }, 'yearly')).toEqual({
      eligible: false,
      reason: 'provider_mapping_missing',
    })
  })

  it('an active plan missing ONLY the yearly mapping is still eligible for monthly', () => {
    expect(resolvePlanEligibility({ ...ACTIVE_PLAN, providerPlanIdYearly: null }, 'monthly')).toEqual({
      eligible: true,
      providerPlanId: 'plan_monthly_1',
    })
  })
})

describe('mapRazorpayHttpStatus', () => {
  it('401/403 -> auth_failed', () => {
    expect(mapRazorpayHttpStatus(401).category).toBe('auth_failed')
    expect(mapRazorpayHttpStatus(403).category).toBe('auth_failed')
  })

  it('429 -> rate_limited', () => {
    expect(mapRazorpayHttpStatus(429).category).toBe('rate_limited')
  })

  it('400/422 -> invalid_plan', () => {
    expect(mapRazorpayHttpStatus(400).category).toBe('invalid_plan')
    expect(mapRazorpayHttpStatus(422).category).toBe('invalid_plan')
  })

  it('500/502/503 -> provider_unavailable', () => {
    expect(mapRazorpayHttpStatus(500).category).toBe('provider_unavailable')
    expect(mapRazorpayHttpStatus(503).category).toBe('provider_unavailable')
  })

  it('every mapped status produces a RazorpayProviderError instance', () => {
    expect(mapRazorpayHttpStatus(401)).toBeInstanceOf(RazorpayProviderError)
  })
})

describe('parseRazorpaySubscriptionResponse', () => {
  it('valid response -> normalized result', () => {
    const result = parseRazorpaySubscriptionResponse({ id: 'sub_123', status: 'created', plan_id: 'plan_monthly_1' })
    expect(result).toEqual({ id: 'sub_123', status: 'created', planId: 'plan_monthly_1' })
  })

  it('non-object body -> malformed_response', () => {
    expect(() => parseRazorpaySubscriptionResponse('not an object')).toThrow(RazorpayProviderError)
    expect(() => parseRazorpaySubscriptionResponse(null)).toThrow(RazorpayProviderError)
  })

  it('missing required fields -> malformed_response', () => {
    try {
      parseRazorpaySubscriptionResponse({ id: 'sub_123' })
      throw new Error('expected to throw')
    } catch (err) {
      expect(err).toBeInstanceOf(RazorpayProviderError)
      expect((err as RazorpayProviderError).category).toBe('malformed_response')
    }
  })
})

describe('createRazorpaySubscription (real fetch logic, exercised only against a mocked fetch)', () => {
  const PARAMS = { providerPlanId: 'plan_monthly_1', totalCount: 120, customerNotify: true, notes: { herhealth_user_id: 'user-1' } }
  const CREDENTIALS = { keyId: 'rzp_test_fake_key_id', keySecret: 'fake_test_secret_not_real' }

  it('successful response -> normalized result, calling fetch exactly once with Basic Auth and the correct endpoint', async () => {
    fetchSpy.mockResolvedValueOnce(fakeFetchResponse(200, { id: 'sub_123', status: 'created', plan_id: 'plan_monthly_1' }))

    const result = await createRazorpaySubscription(PARAMS, CREDENTIALS)

    expect(result).toEqual({ id: 'sub_123', status: 'created', planId: 'plan_monthly_1' })
    expect(fetchSpy).toHaveBeenCalledTimes(1)
    const [url, init] = fetchSpy.mock.calls[0]
    expect(url).toBe('https://api.razorpay.com/v1/subscriptions')
    expect((init as RequestInit).method).toBe('POST')
    const headers = (init as RequestInit).headers as Record<string, string>
    expect(headers.Authorization).toMatch(/^Basic /)
    expect(headers.Authorization).not.toContain(CREDENTIALS.keySecret)
  })

  it('sends plan_id/total_count/customer_notify/notes exactly as documented by the Razorpay Subscriptions API', async () => {
    fetchSpy.mockResolvedValueOnce(fakeFetchResponse(200, { id: 'sub_123', status: 'created', plan_id: 'plan_monthly_1' }))
    await createRazorpaySubscription(PARAMS, CREDENTIALS)
    const body = JSON.parse((fetchSpy.mock.calls[0][1] as RequestInit).body as string)
    expect(body).toEqual({
      plan_id: 'plan_monthly_1',
      total_count: 120,
      customer_notify: 1,
      notes: { herhealth_user_id: 'user-1' },
    })
  })

  it('401 -> auth_failed, without exposing the secret anywhere in the thrown error', async () => {
    fetchSpy.mockResolvedValueOnce(fakeFetchResponse(401, { error: { description: 'invalid key' } }))
    try {
      await createRazorpaySubscription(PARAMS, CREDENTIALS)
      throw new Error('expected to throw')
    } catch (err) {
      expect(err).toBeInstanceOf(RazorpayProviderError)
      expect((err as RazorpayProviderError).category).toBe('auth_failed')
      expect((err as RazorpayProviderError).message).not.toContain(CREDENTIALS.keySecret)
    }
  })

  it('network failure (fetch itself rejects) -> network_error, not an unhandled rejection', async () => {
    fetchSpy.mockRejectedValueOnce(new TypeError('fetch failed'))
    await expect(createRazorpaySubscription(PARAMS, CREDENTIALS)).rejects.toMatchObject({ category: 'network_error' })
  })

  it('malformed JSON body on an otherwise-ok response -> malformed_response', async () => {
    fetchSpy.mockResolvedValueOnce({
      ok: true,
      status: 200,
      json: async () => {
        throw new SyntaxError('not json')
      },
    } as unknown as Response)
    await expect(createRazorpaySubscription(PARAMS, CREDENTIALS)).rejects.toMatchObject({ category: 'malformed_response' })
  })

  it('429 -> rate_limited', async () => {
    fetchSpy.mockResolvedValueOnce(fakeFetchResponse(429, {}))
    await expect(createRazorpaySubscription(PARAMS, CREDENTIALS)).rejects.toMatchObject({ category: 'rate_limited' })
  })
})

describe('mapRazorpaySubscriptionStatus — what a verified authorization is allowed to activate (Step 9/11)', () => {
  it('active -> active', () => {
    expect(mapRazorpaySubscriptionStatus('active')).toBe('active')
  })

  it('SECURITY (Stage 6E P0-1): authenticated is rejected (null), not mapped to trial — no reliable provider-derived expiry exists for this state, and the prior trial mapping is what allowed unbounded access when Razorpay supplied no current_end', () => {
    expect(mapRazorpaySubscriptionStatus('authenticated')).toBeNull()
  })

  it('SECURITY: every other Razorpay state is rejected (null), never guessed at', () => {
    for (const status of ['created', 'pending', 'halted', 'cancelled', 'completed', 'expired']) {
      expect(mapRazorpaySubscriptionStatus(status)).toBeNull()
    }
  })

  it('an unrecognized/unknown status string is also rejected, not defaulted to access', () => {
    expect(mapRazorpaySubscriptionStatus('some_future_razorpay_state')).toBeNull()
  })
})

describe('computeRazorpayHmacHex / verifyRazorpaySignature — Stage 6C correction: real crypto, exercised with no network at all', () => {
  it('computeRazorpayHmacHex is deterministic — same message/secret always produces the same hex digest', async () => {
    const a = await computeRazorpayHmacHex('pay_123|sub_456', 'a-fake-test-secret')
    const b = await computeRazorpayHmacHex('pay_123|sub_456', 'a-fake-test-secret')
    expect(a).toBe(b)
    expect(a).toMatch(/^[0-9a-f]{64}$/) // SHA-256 hex digest length
  })

  it('a different secret produces a different digest for the same message', async () => {
    const a = await computeRazorpayHmacHex('pay_123|sub_456', 'secret-one')
    const b = await computeRazorpayHmacHex('pay_123|sub_456', 'secret-two')
    expect(a).not.toBe(b)
  })

  it('a different message produces a different digest for the same secret', async () => {
    const a = await computeRazorpayHmacHex('pay_123|sub_456', 'same-secret')
    const b = await computeRazorpayHmacHex('pay_999|sub_456', 'same-secret')
    expect(a).not.toBe(b)
  })

  describe('verifyRazorpaySignature', () => {
    const MESSAGE = 'pay_123|sub_456'
    const SECRET = 'a-fake-test-secret-not-real'

    it('SECURITY: accepts the genuine signature computed with the real message/secret', async () => {
      const realSignature = await computeRazorpayHmacHex(MESSAGE, SECRET)
      await expect(verifyRazorpaySignature(MESSAGE, SECRET, realSignature)).resolves.toBe(true)
    })

    it('SECURITY: rejects a signature computed with the WRONG secret (simulates an attacker who does not know RAZORPAY_KEY_SECRET)', async () => {
      const wrongSecretSignature = await computeRazorpayHmacHex(MESSAGE, 'attacker-chosen-secret')
      await expect(verifyRazorpaySignature(MESSAGE, SECRET, wrongSecretSignature)).resolves.toBe(false)
    })

    it('SECURITY: rejects a signature computed for a different message (e.g. a different payment/subscription id pair)', async () => {
      const otherMessageSignature = await computeRazorpayHmacHex('pay_999|sub_456', SECRET)
      await expect(verifyRazorpaySignature(MESSAGE, SECRET, otherMessageSignature)).resolves.toBe(false)
    })

    it('rejects a signature with a single altered character', async () => {
      const realSignature = await computeRazorpayHmacHex(MESSAGE, SECRET)
      const tampered = (realSignature[0] === 'a' ? 'b' : 'a') + realSignature.slice(1)
      await expect(verifyRazorpaySignature(MESSAGE, SECRET, tampered)).resolves.toBe(false)
    })

    it('rejects malformed hex (odd length, non-hex characters, empty string) without throwing', async () => {
      await expect(verifyRazorpaySignature(MESSAGE, SECRET, 'not-hex-at-all')).resolves.toBe(false)
      await expect(verifyRazorpaySignature(MESSAGE, SECRET, 'abc')).resolves.toBe(false)
      await expect(verifyRazorpaySignature(MESSAGE, SECRET, '')).resolves.toBe(false)
    })

    it('rejects a signature of the wrong length (e.g. truncated) without throwing', async () => {
      const realSignature = await computeRazorpayHmacHex(MESSAGE, SECRET)
      await expect(verifyRazorpaySignature(MESSAGE, SECRET, realSignature.slice(0, 10))).resolves.toBe(false)
    })
  })
})

describe('parseRazorpayLiveSubscriptionResponse', () => {
  it('valid response -> normalized live state', () => {
    const result = parseRazorpayLiveSubscriptionResponse({ status: 'active', current_start: 1700000000, current_end: 1702592000 })
    expect(result).toEqual({ status: 'active', currentStart: 1700000000, currentEnd: 1702592000 })
  })

  it('missing current_start/current_end (e.g. a fresh subscription) -> nulls, not an error', () => {
    const result = parseRazorpayLiveSubscriptionResponse({ status: 'authenticated' })
    expect(result).toEqual({ status: 'authenticated', currentStart: null, currentEnd: null })
  })

  it('non-object or missing status -> malformed_response', () => {
    expect(() => parseRazorpayLiveSubscriptionResponse('not an object')).toThrow(RazorpayProviderError)
    expect(() => parseRazorpayLiveSubscriptionResponse({})).toThrow(RazorpayProviderError)
  })
})

describe('fetchRazorpaySubscription (real fetch logic, exercised only against a mocked fetch)', () => {
  const CREDENTIALS = { keyId: 'rzp_test_fake_key_id', keySecret: 'fake_test_secret_not_real' }

  it('GETs the exact subscription-by-id endpoint with Basic Auth, no body', async () => {
    fetchSpy.mockResolvedValueOnce(fakeFetchResponse(200, { status: 'active', current_start: 1, current_end: 2 }))

    const result = await fetchRazorpaySubscription('sub_123', CREDENTIALS)

    expect(result).toEqual({ status: 'active', currentStart: 1, currentEnd: 2 })
    expect(fetchSpy).toHaveBeenCalledTimes(1)
    const [url, init] = fetchSpy.mock.calls[0]
    expect(url).toBe('https://api.razorpay.com/v1/subscriptions/sub_123')
    expect((init as RequestInit).method).toBe('GET')
    expect((init as RequestInit).body).toBeUndefined()
    const headers = (init as RequestInit).headers as Record<string, string>
    expect(headers.Authorization).toMatch(/^Basic /)
    expect(headers.Authorization).not.toContain(CREDENTIALS.keySecret)
  })

  it('401 -> auth_failed', async () => {
    fetchSpy.mockResolvedValueOnce(fakeFetchResponse(401, {}))
    await expect(fetchRazorpaySubscription('sub_123', CREDENTIALS)).rejects.toMatchObject({ category: 'auth_failed' })
  })

  it('network failure -> network_error', async () => {
    fetchSpy.mockRejectedValueOnce(new TypeError('fetch failed'))
    await expect(fetchRazorpaySubscription('sub_123', CREDENTIALS)).rejects.toMatchObject({ category: 'network_error' })
  })
})
