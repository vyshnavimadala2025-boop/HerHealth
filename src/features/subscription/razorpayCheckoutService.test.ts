import { beforeEach, describe, expect, it, vi } from 'vitest'

const invokeMock = vi.fn()

vi.mock('@/lib/supabaseClient', () => ({
  supabase: { functions: { invoke: (...args: unknown[]) => invokeMock(...args) } },
}))

const { prepareRazorpayCheckout } = await import('@/features/subscription/razorpayCheckoutService')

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

  it('throws a friendly error when the Edge Function call fails', async () => {
    invokeMock.mockResolvedValue({ data: null, error: { message: 'boom' } })
    await expect(prepareRazorpayCheckout('premium', 'yearly')).rejects.toThrow('We could not start checkout')
  })

  it('throws a friendly error when no data is returned, even without an explicit error', async () => {
    invokeMock.mockResolvedValue({ data: null, error: null })
    await expect(prepareRazorpayCheckout('premium', 'monthly')).rejects.toThrow('We could not start checkout')
  })
})
