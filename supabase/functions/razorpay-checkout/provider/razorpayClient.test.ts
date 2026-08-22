import { beforeEach, describe, expect, it, vi } from 'vitest'
import {
  createRazorpaySubscription,
  mapRazorpayHttpStatus,
  parseRazorpaySubscriptionResponse,
  RazorpayProviderError,
  resolvePlanEligibility,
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
