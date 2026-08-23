/**
 * Stage 6C — loads the Razorpay Checkout.js script from Razorpay's own CDN
 * (https://checkout.razorpay.com/v1/checkout.js). Per current Razorpay
 * documentation, this script must be loaded directly from that origin for
 * PCI compliance — it cannot be bundled, self-hosted, or proxied.
 *
 * Safe to call from multiple places: a module-level in-flight promise is
 * cached and reused, so concurrent/repeated calls (e.g. a user
 * double-clicking "Upgrade") never inject the script twice.
 */

declare global {
  interface Window {
    Razorpay?: new (options: RazorpayCheckoutOptions) => RazorpayCheckoutInstance
  }
}

export interface RazorpayCheckoutSuccessResponse {
  razorpay_payment_id: string
  razorpay_subscription_id: string
  razorpay_signature: string
}

export interface RazorpayCheckoutOptions {
  key: string
  subscription_id: string
  name: string
  description?: string
  theme?: { color?: string }
  prefill?: { email?: string; name?: string }
  handler: (response: RazorpayCheckoutSuccessResponse) => void
  modal?: {
    ondismiss?: () => void
  }
}

export interface RazorpayCheckoutInstance {
  open: () => void
  on: (event: 'payment.failed', handler: (response: { error: { description?: string } }) => void) => void
}

const RAZORPAY_CHECKOUT_SCRIPT_SRC = 'https://checkout.razorpay.com/v1/checkout.js'

let loadPromise: Promise<void> | null = null

/**
 * Test-only: clears the cached in-flight/resolved load promise so each
 * test starts from a clean slate. Real app code never calls this — the
 * cache is deliberately permanent for the lifetime of a page load.
 */
export function __resetRazorpayCheckoutLoaderForTests(): void {
  loadPromise = null
}

export function loadRazorpayCheckout(): Promise<void> {
  if (typeof window === 'undefined') {
    return Promise.reject(new Error('Checkout is only available in the browser.'))
  }

  if (window.Razorpay) {
    return Promise.resolve()
  }

  if (loadPromise) {
    return loadPromise
  }

  loadPromise = new Promise<void>((resolve, reject) => {
    const existing = document.querySelector<HTMLScriptElement>(`script[src="${RAZORPAY_CHECKOUT_SCRIPT_SRC}"]`)
    if (existing) {
      existing.addEventListener('load', () => resolve(), { once: true })
      existing.addEventListener('error', () => reject(new Error('Unable to load checkout. Please try again.')), {
        once: true,
      })
      return
    }

    const script = document.createElement('script')
    script.src = RAZORPAY_CHECKOUT_SCRIPT_SRC
    script.async = true
    script.onload = () => resolve()
    script.onerror = () => reject(new Error('Unable to load checkout. Please try again.'))
    document.head.appendChild(script)
  }).catch((error) => {
    // Failure isn't cached — a transient network issue shouldn't
    // permanently block a later retry.
    loadPromise = null
    throw error
  })

  return loadPromise
}
