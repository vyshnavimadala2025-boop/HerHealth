/**
 * Stage 6B — Razorpay provider configuration. Mirrors
 * supabase/functions/visual-insight-process/provider/config.ts's pattern:
 * env var NAMES are documented and exported as constants, actual secret
 * VALUES are only ever read via Deno.env.get(...) at the point of use
 * (razorpayClient.ts / index.ts), never here, never logged, never present
 * in any frontend-reachable (VITE_-prefixed) variable.
 *
 * Set via `supabase secrets set RAZORPAY_KEY_ID=... RAZORPAY_KEY_SECRET=...`
 * on the real project — Test Mode keys only for this stage (Stage 6B is
 * explicitly Test Mode only; no live credentials exist anywhere in this
 * repository). Not requested from or configured by anyone in this session.
 */
export const RAZORPAY_KEY_ID_ENV = 'RAZORPAY_KEY_ID'
export const RAZORPAY_KEY_SECRET_ENV = 'RAZORPAY_KEY_SECRET'

/** Per current Razorpay API docs: https://api.razorpay.com/v1 fronts every REST endpoint. */
export const RAZORPAY_API_BASE = 'https://api.razorpay.com/v1'

/**
 * Razorpay's Subscription object requires a finite total_count (number of
 * billing cycles) — there is no "bill forever until cancelled" value in
 * their API. These are deliberately generous, product-reviewable
 * placeholders (10 years either way), not a number Razorpay's
 * documentation mandates. A real subscription is expected to be replaced
 * (Monthly<->Yearly, or renewed) long before either count is exhausted;
 * exhausting total_count is not a scenario Stage 6B handles — flagged as
 * a later-stage concern, not silently assumed away.
 */
export const TOTAL_COUNT_BY_INTERVAL = {
  monthly: 120,
  yearly: 20,
} as const
