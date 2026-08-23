// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { __resetRazorpayCheckoutLoaderForTests, loadRazorpayCheckout } from '@/features/subscription/loadRazorpayCheckout'

/**
 * jsdom-scoped (script injection into document.head, window.Razorpay) —
 * same reasoning as ErrorBoundary.test.tsx / RequireEntitlement.test.tsx.
 * No real network request is made — script load/error is simulated by
 * dispatching events on the injected <script> element directly.
 */

function injectedScript(): HTMLScriptElement | null {
  return document.querySelector('script[src="https://checkout.razorpay.com/v1/checkout.js"]')
}

beforeEach(() => {
  delete (window as { Razorpay?: unknown }).Razorpay
  document.head.querySelectorAll('script[src*="checkout.razorpay.com"]').forEach((el) => el.remove())
  __resetRazorpayCheckoutLoaderForTests()
})

afterEach(() => {
  document.head.querySelectorAll('script[src*="checkout.razorpay.com"]').forEach((el) => el.remove())
})

describe('loadRazorpayCheckout', () => {
  it('resolves immediately without injecting a script if window.Razorpay already exists', async () => {
    ;(window as unknown as { Razorpay: unknown }).Razorpay = function FakeRazorpay() {}
    await expect(loadRazorpayCheckout()).resolves.toBeUndefined()
    expect(injectedScript()).toBeNull()
  })

  it('injects the script from the exact Razorpay CDN URL, and resolves once it loads', async () => {
    const promise = loadRazorpayCheckout()
    const script = injectedScript()
    expect(script).not.toBeNull()
    expect(script?.src).toBe('https://checkout.razorpay.com/v1/checkout.js')
    script?.dispatchEvent(new Event('load'))
    await expect(promise).resolves.toBeUndefined()
  })

  it('never injects the script twice for concurrent calls', async () => {
    const first = loadRazorpayCheckout()
    const second = loadRazorpayCheckout()
    const scripts = document.head.querySelectorAll('script[src="https://checkout.razorpay.com/v1/checkout.js"]')
    expect(scripts.length).toBe(1)
    injectedScript()?.dispatchEvent(new Event('load'))
    await Promise.all([first, second])
  })

  it('rejects with a friendly error on script load failure, and allows a later retry to inject again', async () => {
    const failing = loadRazorpayCheckout()
    injectedScript()?.dispatchEvent(new Event('error'))
    await expect(failing).rejects.toThrow('Unable to load checkout')

    document.head.querySelectorAll('script[src*="checkout.razorpay.com"]').forEach((el) => el.remove())
    const retry = loadRazorpayCheckout()
    expect(injectedScript()).not.toBeNull()
    injectedScript()?.dispatchEvent(new Event('load'))
    await expect(retry).resolves.toBeUndefined()
  })
})
