import { lazy, Suspense } from 'react'
import { Crown } from 'lucide-react'
import FeatureUnavailableNotice from '@/features/featureAvailability/FeatureUnavailableNotice'

// Dev-only CareBox preview entry: removed from production builds.
const CareBoxPreviewEntry = import.meta.env.DEV ? lazy(() => import('@/features/carebox/preview/CareBoxPreviewEntry')) : null

/**
 * Shown at /subscription and /subscription/history while payments are
 * paused. Deliberately reads no subscription, plan or billing data — so it
 * can never show a misleading Premium or payment status — and makes no
 * claim about any individual account.
 */
function PaymentsPausedPage() {
  return (
    <>
      <FeatureUnavailableNotice
        icon={Crown}
        eyebrow="Subscription"
        title="Plans aren't available right now"
        description="SIRILA isn't offering paid plans or taking payments at the moment. You don't need a plan to use SIRILA's current features."
        statusLabel="Paused"
      />
      {CareBoxPreviewEntry && (
        <div className="px-4 pb-12 sm:px-6">
          <Suspense fallback={null}>
            <CareBoxPreviewEntry variant="subscription" />
          </Suspense>
        </div>
      )}
    </>
  )
}

export default PaymentsPausedPage
