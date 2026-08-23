// SIRILA Razorpay Checkout — Stage 6B: provider foundation
//
// Creates a Razorpay Subscription object for an authenticated user's
// selected HerHealth plan and records the provider mapping. This function
// does NOT verify any payment, does NOT process a webhook, and does NOT
// grant premium access — creating a Razorpay Subscription object is
// access-neutral (see 0047_razorpay_provider_foundation.sql's header note
// and record_own_subscription_provider_mapping(), which never touches
// plan_id/status/any period field). Stage 6C adds the payment-verification
// RPC that actually moves a subscription into paid access, after the
// user completes Razorpay Checkout and this server independently verifies
// the resulting signature — that flow does not exist yet.
//
// TRUST BOUNDARY (Step 13): the client sends only a plan slug and a
// billing interval. Every other value — whether the plan exists, is
// active, and which Razorpay Plan id it maps to — is looked up fresh from
// the database on every request, never accepted from the client. The
// amount charged is entirely determined by the Razorpay Plan object
// (configured out-of-band by an admin/ops, referenced by
// plans.provider_plan_id_monthly/yearly), which this function resolves
// server-side — the client never supplies or influences a price.
//
// Same architectural precedent as visual-insight-process/index.ts:
// Deno.serve, user-scoped Supabase client built from the caller's own JWT
// (no service-role key used or referenced anywhere in this function),
// authorization/business rules delegated to a SECURITY DEFINER RPC for
// the one write this function performs, provider/Postgres error detail
// never echoed to the client.
//
// Deployment (not done by this migration/commit — requires the Supabase
// CLI, which this assistant does not have access to in this environment):
//   supabase functions deploy razorpay-checkout
//   supabase secrets set RAZORPAY_KEY_ID=... RAZORPAY_KEY_SECRET=...
// (Test Mode keys only — see the Stage 6B report for why no live
// credentials exist anywhere in this repository.)

import { createClient } from 'jsr:@supabase/supabase-js@2'
import { RAZORPAY_KEY_ID_ENV, RAZORPAY_KEY_SECRET_ENV, TOTAL_COUNT_BY_INTERVAL } from './provider/config.ts'
import {
  createRazorpaySubscription,
  RazorpayProviderError,
  resolvePlanEligibility,
  type BillingInterval,
} from './provider/razorpayClient.ts'

const SUPABASE_URL = Deno.env.get('SUPABASE_URL')
const SUPABASE_ANON_KEY = Deno.env.get('SUPABASE_ANON_KEY')

interface CheckoutRequest {
  planSlug?: string
  billingInterval?: string
}

function jsonResponse(body: unknown, status: number): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })
}

function isBillingInterval(value: unknown): value is BillingInterval {
  return value === 'monthly' || value === 'yearly'
}

Deno.serve(async (req: Request) => {
  if (req.method !== 'POST') {
    return jsonResponse({ error: 'method not allowed' }, 405)
  }

  if (!SUPABASE_URL || !SUPABASE_ANON_KEY) {
    // Fails closed — same platform-wide rule as visual-insight-process.
    return jsonResponse({ error: 'server misconfigured' }, 500)
  }

  const authHeader = req.headers.get('Authorization')
  if (!authHeader) {
    return jsonResponse({ error: 'authentication required' }, 401)
  }

  // Scoped to the calling user's own JWT — this client can only ever act
  // as that user, subject to the exact same RLS/RPC grants as a direct
  // client call. No service-role key is used or referenced anywhere in
  // this function.
  const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
    global: { headers: { Authorization: authHeader } },
  })

  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser()

  if (authError || !user) {
    return jsonResponse({ error: 'authentication required' }, 401)
  }

  let body: CheckoutRequest
  try {
    body = await req.json()
  } catch {
    return jsonResponse({ error: 'invalid request body' }, 400)
  }

  if (!body.planSlug || typeof body.planSlug !== 'string') {
    return jsonResponse({ error: 'planSlug is required' }, 400)
  }
  if (!isBillingInterval(body.billingInterval)) {
    return jsonResponse({ error: 'billingInterval must be "monthly" or "yearly"' }, 400)
  }
  const billingInterval = body.billingInterval

  // The ONLY source of truth for eligibility/price is this fresh database
  // read — body.planSlug is used purely as a lookup key.
  const { data: planRow, error: planError } = await supabase
    .from('plans')
    .select('id, slug, is_active, provider_plan_id_monthly, provider_plan_id_yearly')
    .eq('slug', body.planSlug)
    .maybeSingle()

  if (planError) {
    return jsonResponse({ error: 'unable to verify plan' }, 500)
  }

  const eligibility = resolvePlanEligibility(
    planRow
      ? {
          id: planRow.id,
          slug: planRow.slug,
          isActive: planRow.is_active,
          providerPlanIdMonthly: planRow.provider_plan_id_monthly,
          providerPlanIdYearly: planRow.provider_plan_id_yearly,
        }
      : null,
    billingInterval,
  )

  if (!eligibility.eligible) {
    const status = eligibility.reason === 'plan_not_found' ? 404 : 400
    return jsonResponse({ error: 'this plan is not available for checkout' }, status)
  }

  const keyId = Deno.env.get(RAZORPAY_KEY_ID_ENV)
  const keySecret = Deno.env.get(RAZORPAY_KEY_SECRET_ENV)
  if (!keyId || !keySecret) {
    return jsonResponse({ error: 'server misconfigured' }, 500)
  }

  try {
    const subscription = await createRazorpaySubscription(
      {
        providerPlanId: eligibility.providerPlanId,
        totalCount: TOTAL_COUNT_BY_INTERVAL[billingInterval],
        customerNotify: true,
        notes: { herhealth_user_id: user.id, herhealth_plan_slug: body.planSlug },
      },
      { keyId, keySecret },
    )

    // Records provider identifiers AND which HerHealth plan/interval this
    // checkout is for (0048 extended this RPC's signature) — still never
    // touches plan_id/status/any period field itself (see 0047/0048's RPC
    // comments), so this call cannot grant paid access on its own.
    // pending_plan_id/pending_billing_interval are what let
    // verify_and_activate_own_subscription() (0048) later activate the
    // EXACT plan validated here, without trusting a plan id supplied at
    // verification time.
    const { error: rpcError } = await supabase.rpc('record_own_subscription_provider_mapping', {
      p_provider: 'razorpay',
      p_provider_subscription_id: subscription.id,
      p_pending_plan_id: planRow!.id,
      p_pending_billing_interval: billingInterval,
      p_provider_customer_id: null,
    })

    if (rpcError) {
      return jsonResponse({ error: 'unable to prepare checkout' }, 500)
    }

    // Safe payload only: the Razorpay key id is a publishable-style
    // identifier required by Razorpay Checkout in the browser (current
    // Razorpay docs) — never the key secret. The subscription id is
    // needed to open Checkout; it grants nothing on its own.
    return jsonResponse({ subscriptionId: subscription.id, keyId }, 200)
  } catch (err) {
    if (err instanceof RazorpayProviderError) {
      const status =
        err.category === 'auth_failed' || err.category === 'provider_unavailable'
          ? 503
          : err.category === 'rate_limited'
            ? 429
            : 502
      // Never echoes the raw provider error text/credentials to the client.
      return jsonResponse({ error: 'unable to start checkout right now' }, status)
    }
    return jsonResponse({ error: 'unable to start checkout right now' }, 500)
  }
})
