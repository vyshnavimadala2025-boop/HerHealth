import { beforeEach, describe, expect, it, vi } from 'vitest'
import { FunctionsFetchError, FunctionsHttpError, FunctionsRelayError } from '@supabase/supabase-js'
import { RazorpayCheckoutError } from '@/features/subscription/checkoutFailureMessaging'

const invokeMock = vi.fn()

vi.mock('@/lib/supabaseClient', () => ({
  supabase: { functions: { invoke: (...args: unknown[]) => invokeMock(...args) } },
}))

const { prepareRazorpayCheckout, verifyRazorpayPayment } = await import('@/features/subscription/razorpayCheckoutService')

beforeEach(() => {
  invokeMock.mockReset()
})

describe('prepareRazorpayCheckout', () => {
  it('invokes the razorpay-checkout Edge Function with planSlug/billingInterval and returns the safe payload', async () => {
    invokeMock.mockResolvedValue({ data: { subscriptionId: 'sub_123', keyId: 'rzp_test_fake' }, error: null })

    const result = await prepareRazorpayCheckout('premium', 'monthly')

    expect(invokeMock).toHaveBeenCalledWith('razorpay-checkout', {
      body: { planSlug: 'premium', billingInterval: 'monthly' },
    })
    expect(result).toEqual({ subscriptionId: 'sub_123', keyId: 'rzp_test_fake' })
  })

  it('throws a RazorpayCheckoutError when the Edge Function call fails, never a plain generic Error', async () => {
    invokeMock.mockResolvedValue({ data: null, error: { message: 'boom' } })
    await expect(prepareRazorpayCheckout('premium', 'yearly')).rejects.toBeInstanceOf(RazorpayCheckoutError)
  })

  it('throws checkout_initialization_failed for a 400/401/404 HTTP response', async () => {
    for (const status of [400, 401, 404]) {
      invokeMock.mockResolvedValue({ data: null, error: new FunctionsHttpError({ status }) })
      const error = await prepareRazorpayCheckout('premium', 'monthly').catch((e) => e)
      expect(error).toBeInstanceOf(RazorpayCheckoutError)
      expect(error.category).toBe('checkout_initialization_failed')
    }
  })

  it('throws provider_unavailable for a 429/502/503 HTTP response', async () => {
    for (const status of [429, 502, 503]) {
      invokeMock.mockResolvedValue({ data: null, error: new FunctionsHttpError({ status }) })
      const error = await prepareRazorpayCheckout('premium', 'monthly').catch((e) => e)
      expect(error.category).toBe('provider_unavailable')
    }
  })

  it('throws server_error for a 500 HTTP response', async () => {
    invokeMock.mockResolvedValue({ data: null, error: new FunctionsHttpError({ status: 500 }) })
    const error = await prepareRazorpayCheckout('premium', 'monthly').catch((e) => e)
    expect(error.category).toBe('server_error')
  })

  it('throws network_error when the request never reached the Edge Function (FunctionsFetchError/FunctionsRelayError)', async () => {
    invokeMock.mockResolvedValue({ data: null, error: new FunctionsFetchError({}) })
    const fetchErr = await prepareRazorpayCheckout('premium', 'monthly').catch((e) => e)
    expect(fetchErr.category).toBe('network_error')

    invokeMock.mockResolvedValue({ data: null, error: new FunctionsRelayError({}) })
    const relayErr = await prepareRazorpayCheckout('premium', 'monthly').catch((e) => e)
    expect(relayErr.category).toBe('network_error')
  })

  it('throws unknown_error for no data and no error object, and for an unmapped status code', async () => {
    invokeMock.mockResolvedValue({ data: null, error: null })
    const noError = await prepareRazorpayCheckout('premium', 'monthly').catch((e) => e)
    expect(noError.category).toBe('unknown_error')

    invokeMock.mockResolvedValue({ data: null, error: new FunctionsHttpError({ status: 418 }) })
    const unmapped = await prepareRazorpayCheckout('premium', 'monthly').catch((e) => e)
    expect(unmapped.category).toBe('unknown_error')
  })

  it('SECURITY: never includes the Edge Function response body/error message text on the thrown error', async () => {
    invokeMock.mockResolvedValue({
      data: null,
      error: Object.assign(new FunctionsHttpError({ status: 400 }), { message: 'this plan is not available for checkout' }),
    })
    const error = await prepareRazorpayCheckout('premium', 'monthly').catch((e) => e)
    expect(error.message).not.toContain('this plan is not available for checkout')
    expect(error.detail).toBeUndefined()
  })
})

describe('verifyRazorpayPayment', () => {
  it('invokes razorpay-verify-payment with only paymentId/signature — never a status, plan, or amount', async () => {
    invokeMock.mockResolvedValue({ data: { status: 'active' }, error: null })

    const result = await verifyRazorpayPayment('pay_123', 'sig_abc')

    expect(invokeMock).toHaveBeenCalledWith('razorpay-verify-payment', {
      body: { razorpayPaymentId: 'pay_123', razorpaySignature: 'sig_abc' },
    })
    expect(invokeMock.mock.calls[0][1].body).not.toHaveProperty('status')
    expect(invokeMock.mock.calls[0][1].body).not.toHaveProperty('planId')
    expect(invokeMock.mock.calls[0][1].body).not.toHaveProperty('amount')
    expect(result).toEqual({ status: 'active' })
  })

  it('throws a RazorpayCheckoutError when verification fails, never a plain generic Error', async () => {
    invokeMock.mockResolvedValue({ data: null, error: { message: 'boom' } })
    await expect(verifyRazorpayPayment('pay_123', 'sig_abc')).rejects.toBeInstanceOf(RazorpayCheckoutError)
  })

  it('throws verification_failed for a 400/401 HTTP response (deliberately generic — never distinguishes cause)', async () => {
    for (const status of [400, 401]) {
      invokeMock.mockResolvedValue({ data: null, error: new FunctionsHttpError({ status }) })
      const error = await verifyRazorpayPayment('pay_123', 'sig_abc').catch((e) => e)
      expect(error.category).toBe('verification_failed')
    }
  })

  it('throws verification_pending for a 409 HTTP response — distinct from an outright failure', async () => {
    invokeMock.mockResolvedValue({ data: null, error: new FunctionsHttpError({ status: 409 }) })
    const error = await verifyRazorpayPayment('pay_123', 'sig_abc').catch((e) => e)
    expect(error.category).toBe('verification_pending')
  })

  it('throws provider_unavailable for a 502/503 HTTP response, and server_error for a 500', async () => {
    invokeMock.mockResolvedValue({ data: null, error: new FunctionsHttpError({ status: 502 }) })
    expect((await verifyRazorpayPayment('pay_123', 'sig_abc').catch((e) => e)).category).toBe('provider_unavailable')

    invokeMock.mockResolvedValue({ data: null, error: new FunctionsHttpError({ status: 500 }) })
    expect((await verifyRazorpayPayment('pay_123', 'sig_abc').catch((e) => e)).category).toBe('server_error')
  })

  it('throws network_error for a FunctionsFetchError', async () => {
    invokeMock.mockResolvedValue({ data: null, error: new FunctionsFetchError({}) })
    const error = await verifyRazorpayPayment('pay_123', 'sig_abc').catch((e) => e)
    expect(error.category).toBe('network_error')
  })
})
