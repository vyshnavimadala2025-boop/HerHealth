import { useState } from 'react'
import { Link } from 'react-router-dom'
import { toast } from 'sonner'
import { AlertTriangle, ShieldCheck } from 'lucide-react'
import { Button } from '@/components/ui/button'
import FullScreenLoader from '@/components/shared/FullScreenLoader'
import ScrollReveal from '@/components/shared/ScrollReveal'
import AmbientOrb from '@/components/shared/AmbientOrb'
import PlanCard from '@/features/subscription/PlanCard'
import { resolveHasActiveAccess, useSubscription } from '@/features/subscription/useSubscription'
import { usePlans } from '@/features/subscription/usePlans'
import { activatePlan, cancelSubscription } from '@/features/subscription/subscriptionService'
import { prepareRazorpayCheckout, verifyRazorpayPayment } from '@/features/subscription/razorpayCheckoutService'
import { loadRazorpayCheckout, type RazorpayCheckoutSuccessResponse } from '@/features/subscription/loadRazorpayCheckout'
import { classifyCheckoutFailure, RazorpayCheckoutError } from '@/features/subscription/checkoutFailureMessaging'
import { useAuth } from '@/features/auth/useAuth'
import type { BillingInterval, PlanId } from '@/features/subscription/types'
import { cn } from '@/lib/utils'
import Main from '@/components/shared/Main'

const BILLING_INTERVALS: { value: BillingInterval; label: string }[] = [
  { value: 'monthly', label: 'Monthly' },
  { value: 'yearly', label: 'Yearly' },
]

/**
 * Self-service plan management. As of Stage 6C
 * (razorpay-checkout / razorpay-verify-payment Edge Functions +
 * 0048_razorpay_payment_verification.sql), selecting Premium opens a real
 * Razorpay Checkout flow: the server creates the Razorpay Subscription and
 * returns only safe checkout data (prepareRazorpayCheckout), the browser
 * never decides anything about price/plan/access itself, and a successful
 * Checkout authorization is sent to the server for independent signature
 * verification (verifyRazorpayPayment) BEFORE this page ever calls
 * refresh() — the trusted mutation happens entirely server-side
 * (verify_and_activate_own_subscription, 0048); this component only
 * re-reads state afterward, it never sets it.
 */
function SubscriptionPage() {
  const { user } = useAuth()
  const { subscription, status, planId, hasActiveAccess, hasPendingCheckout, refresh } = useSubscription()
  const { plans, status: plansStatus, refresh: refreshPlans } = usePlans()
  const [billingInterval, setBillingInterval] = useState<BillingInterval>('monthly')
  const [processingPlanId, setProcessingPlanId] = useState<PlanId | null>(null)
  // Stage 6E-3 — true only for the phase between "Checkout widget closed
  // with an authorization" and "server has independently verified it" (or
  // rejected it). Distinct from processingPlanId, which also covers
  // "Checkout widget is still open" — that earlier phase must not claim
  // verification is underway, since no payment has happened yet.
  const [isVerifyingPayment, setIsVerifyingPayment] = useState(false)

  const startPremiumCheckout = async () => {
    const preparation = await prepareRazorpayCheckout('premium', billingInterval)
    await loadRazorpayCheckout()

    if (!window.Razorpay) {
      throw new RazorpayCheckoutError('checkout_initialization_failed')
    }

    // Distinguishes "user cancelled" from "server verified the payment" —
    // both resolve without throwing, but only the latter should ever
    // trigger a "Welcome to Premium" success message or imply access
    // changed (Step 14: closing/cancelling Checkout must never look like
    // a successful upgrade).
    return new Promise<'verified' | 'cancelled'>((resolve, reject) => {
      const checkout = new window.Razorpay!({
        key: preparation.keyId,
        subscription_id: preparation.subscriptionId,
        name: 'SIRILA',
        description: 'SIRILA Premium subscription',
        prefill: user?.email ? { email: user.email } : undefined,
        theme: { color: '#7C3AED' },
        // The browser never marks anything active itself — a successful
        // authorization is just a signal to ask the server to verify.
        // Verification failure here means NO access, same as any other
        // rejection (Step 14) — resolve('verified') only runs after
        // verifyRazorpayPayment() has actually succeeded server-side.
        handler: (response: RazorpayCheckoutSuccessResponse) => {
          setIsVerifyingPayment(true)
          verifyRazorpayPayment(response.razorpay_payment_id, response.razorpay_signature)
            .then(() => resolve('verified'))
            .catch(reject)
        },
        modal: {
          // User closed Checkout without completing it — no activation,
          // no error toast; they simply return to the pricing page.
          ondismiss: () => resolve('cancelled'),
        },
      })

      checkout.on('payment.failed', (response) => {
        reject(new RazorpayCheckoutError('payment_failed', response.error?.description))
      })

      checkout.open()
    })
  }

  const handleSelectPlan = async (targetPlanId: PlanId) => {
    if (!user) return
    setProcessingPlanId(targetPlanId)
    try {
      if (targetPlanId === 'free') {
        await activatePlan(user.id, targetPlanId)
        await refresh()
        toast.success("You're on the Free plan.")
        return
      }

      const outcome = await startPremiumCheckout()
      if (outcome === 'cancelled') return

      // refresh() re-reads the server's own state — it is the only source
      // of truth for whether access actually changed (Step 13). Only
      // reached once verifyRazorpayPayment() has already succeeded.
      await refresh()
      toast.success('Welcome to SIRILA Premium.')
    } catch (error) {
      // Stage 6E-5 — only the premium/checkout path is reclassified through
      // classifyCheckoutFailure(); the free-plan downgrade path (above)
      // keeps its existing plain-Error handling unchanged, since it never
      // goes through Razorpay at all and this stage is scoped to payment
      // failure messaging only.
      if (targetPlanId === 'premium') {
        // Re-reads state fresh (never trusts a stale closure value) so a
        // race — e.g. the webhook already activated this row while the
        // synchronous verify call above was erroring out — is reflected
        // accurately rather than shown as a false failure (Step 4: a
        // client-side observation may explain what just happened, but only
        // useSubscription()'s own re-read may ever justify an "already
        // active" claim).
        const latest = await refresh()
        const isAlreadyActive = !!latest && latest.planId === 'premium' && resolveHasActiveAccess(latest, 'premium')
        const failure = classifyCheckoutFailure({ error, isAlreadyActive })
        if (failure.message) {
          toast.error(failure.retryAdvice ? `${failure.message} ${failure.retryAdvice}` : failure.message)
        }
      } else {
        toast.error(error instanceof Error ? error.message : 'Something went wrong.')
      }
    } finally {
      setProcessingPlanId(null)
      setIsVerifyingPayment(false)
    }
  }

  const handleCancel = async () => {
    if (!user) return
    setProcessingPlanId(planId)
    try {
      await cancelSubscription(user.id)
      await refresh()
      toast.success('Your subscription will end at the close of the current billing period.')
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Something went wrong.')
    } finally {
      setProcessingPlanId(null)
    }
  }

  if (status === 'loading' || plansStatus === 'loading') return <FullScreenLoader />

  if (status === 'error' || plansStatus === 'error') {
    return (
      <Main className="flex flex-1 flex-col items-center justify-center gap-4 bg-hero-panel px-4 py-16 text-center">
        <AlertTriangle className="size-8 text-attention" aria-hidden="true" />
        <p className="max-w-sm text-body text-hero-panel-foreground/80">
          We couldn&apos;t load your subscription. Please check your connection and try again.
        </p>
        <Button
          type="button"
          variant="outline"
          onClick={() => {
            refresh()
            refreshPlans()
          }}
          className="border-hero-panel-foreground/25 bg-transparent text-hero-panel-foreground hover:bg-hero-panel-foreground/10"
        >
          Try again
        </Button>
      </Main>
    )
  }

  // A premium plan_id whose status has lapsed (past_due/expired/cancelled
  // with the period already over) must never render as an active "Current
  // plan" — hasActiveAccess (useSubscription.ts) is the single check for
  // this, reused here and in SubscriptionDashboardTile so the two can't
  // disagree with each other about whether access is actually live.
  const isLapsedPremium = planId === 'premium' && !hasActiveAccess
  const isPremiumActive = planId === 'premium' && hasActiveAccess && !subscription?.cancelAtPeriodEnd
  // Stage 6E-3 — a checkout was started (this tab or another) and never
  // resolved either way. Suppressed while this tab is actively mid-flow
  // (processingPlanId === 'premium') so it doesn't appear alongside, and
  // contradict, the live "Verifying your payment…" button state above.
  const showPendingCheckoutBanner = hasPendingCheckout && processingPlanId !== 'premium'

  return (
    <Main className="relative flex-1 overflow-hidden bg-hero-panel">
      <AmbientOrb color="var(--primary)" size={520} top="-160px" left="8%" opacity={0.16} />
      <AmbientOrb color="var(--lavender)" size={420} top="30%" right="-120px" opacity={0.14} />
      <AmbientOrb color="var(--peach)" size={380} bottom="-140px" left="30%" opacity={0.1} />

      <div className="relative mx-auto flex w-full max-w-5xl flex-col items-center gap-4 px-4 pt-16 pb-8 text-center sm:px-6 lg:pt-24">
        <ScrollReveal>
          <p className="flex items-center justify-center gap-1.5 text-caption font-medium tracking-[0.16em] text-peach uppercase">
            <ShieldCheck className="size-3.5" aria-hidden="true" />
            SIRILA Subscription
          </p>
        </ScrollReveal>
        <ScrollReveal delay={80}>
          <h1 className="max-w-2xl text-title font-display text-hero-panel-foreground sm:text-display">
            Choose the level of support that&apos;s right for you.
          </h1>
        </ScrollReveal>
        <ScrollReveal delay={140}>
          <p className="max-w-xl text-body-lg text-hero-panel-foreground/75">
            Start with SIRILA&apos;s essential wellness experience and unlock deeper intelligence when
            you&apos;re ready.
          </p>
        </ScrollReveal>
      </div>

      <div className="relative flex justify-center pb-8">
        <div
          aria-label="Billing interval"
          className="inline-flex items-center gap-1 rounded-full border border-hero-panel-foreground/15 bg-hero-panel-foreground/5 p-1"
        >
          {BILLING_INTERVALS.map((interval) => (
            <button
              key={interval.value}
              type="button"
              aria-pressed={billingInterval === interval.value}
              onClick={() => setBillingInterval(interval.value)}
              className={cn(
                'rounded-full px-4 py-1.5 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hero-panel-accent',
                billingInterval === interval.value
                  ? 'bg-hero-panel-foreground text-hero-panel'
                  : 'text-hero-panel-foreground/65 hover:text-hero-panel-foreground',
              )}
            >
              {interval.label}
            </button>
          ))}
        </div>
      </div>

      {showPendingCheckoutBanner && (
        <div className="relative mx-auto flex w-full max-w-4xl items-start gap-3 px-4 pb-6 sm:px-6">
          <div className="flex w-full flex-col items-start gap-3 rounded-2xl border border-hero-panel-foreground/15 bg-hero-panel-foreground/5 p-4 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-body text-hero-panel-foreground/85">
              We&rsquo;re still waiting to hear back about a recent Premium checkout. If you completed payment, this
              usually resolves within a few minutes — no need to pay again. If it doesn&rsquo;t update shortly, you
              can safely try again below.
            </p>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={refresh}
              className="shrink-0 border-hero-panel-foreground/25 bg-transparent text-hero-panel-foreground hover:bg-hero-panel-foreground/10"
            >
              Check status
            </Button>
          </div>
        </div>
      )}

      {isLapsedPremium && (
        <div className="relative mx-auto flex w-full max-w-4xl items-start gap-3 px-4 pb-6 sm:px-6">
          <div className="flex w-full items-start gap-3 rounded-2xl border border-attention/30 bg-attention/10 p-4">
            <AlertTriangle className="mt-0.5 size-4 shrink-0 text-attention" aria-hidden="true" />
            <p className="text-body text-hero-panel-foreground/85">
              {subscription?.status === 'past_due'
                ? "There was a problem with your last payment. Reactivate Premium below to restore access."
                : "Your Premium subscription has ended. Reactivate below whenever you're ready."}
            </p>
          </div>
        </div>
      )}

      <div className="relative mx-auto grid w-full max-w-4xl grid-cols-1 gap-6 px-4 pb-10 sm:px-6 lg:grid-cols-2">
        {plans.map((plan, index) => (
          <ScrollReveal key={plan.slug} delay={index * 100}>
            <PlanCard
              plan={plan}
              billingInterval={billingInterval}
              isCurrentPlan={plan.slug === planId && (plan.slug === 'free' || hasActiveAccess)}
              isProcessing={processingPlanId === plan.slug}
              processingLabel={
                isVerifyingPayment && processingPlanId === plan.slug ? 'Verifying your payment…' : undefined
              }
              onSelect={() => handleSelectPlan(plan.slug)}
            />
          </ScrollReveal>
        ))}
      </div>

      {isPremiumActive && (
        <div className="relative mx-auto flex w-full max-w-4xl justify-center px-4 pb-4 sm:px-6">
          <button
            type="button"
            onClick={handleCancel}
            disabled={processingPlanId === 'premium'}
            className="text-caption text-hero-panel-foreground/50 underline-offset-2 hover:text-hero-panel-foreground/80 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hero-panel-accent rounded"
          >
            Cancel subscription
          </button>
        </div>
      )}

      {subscription?.cancelAtPeriodEnd && (
        <p className="relative mx-auto max-w-md px-4 pb-4 text-center text-caption text-attention">
          Your Premium access continues
          {subscription.currentPeriodEnd
            ? ` until ${new Date(subscription.currentPeriodEnd).toLocaleDateString(undefined, { month: 'long', day: 'numeric', year: 'numeric' })}`
            : ' until the end of your current billing period'}
          , then moves to Free.
        </p>
      )}

      <div className="relative mx-auto flex max-w-2xl flex-col items-center gap-2 px-4 pb-20 text-center sm:px-6">
        <p className="text-caption text-hero-panel-foreground/45">
          You can change or cancel your plan at any time. SIRILA never shares or sells your personal
          wellness data, regardless of plan.
        </p>
        <Link
          to="/subscription/history"
          className="text-caption text-hero-panel-foreground/60 underline-offset-2 hover:text-hero-panel-foreground/90 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hero-panel-accent rounded"
        >
          View billing history
        </Link>
      </div>
    </Main>
  )
}

export default SubscriptionPage
