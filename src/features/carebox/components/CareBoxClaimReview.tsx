import { useId } from 'react'
import { MapPin, MapPinOff } from 'lucide-react'
import { Button } from '@/components/ui/button'
import type { AddressSnapshot, CareBoxPackage, OrderItemSnapshot } from '../types'
import { Panel, PriceLine, TierChip } from './careboxUi'
import { DELIVERY_AREA_PENDING_NOTE, MEMBER_ADDRESS_ACCESS } from './careboxCopy'

/** Result of the server's pincode serviceability check. `unchecked` until pilot areas exist. */
export type DeliveryAreaStatus = 'unchecked' | 'serviceable' | 'not_serviceable'

interface ClaimReviewProps {
  pkg: CareBoxPackage
  /** Items resolved server-side from preferences into SKUs. */
  items: OrderItemSnapshot[]
  address: AddressSnapshot
  deliveryArea: DeliveryAreaStatus
  /** False while payments are paused (featureAvailability `payments`). */
  paymentsAvailable: boolean
  submitting?: boolean
  onContinue?: () => void
}

/**
 * Review before paying for a CareBox add-on (pilot, doc 01 §10.1 D1; doc 03 §3.7).
 * Only a server-verified price is shown; the server re-verifies eligibility,
 * price and delivery area when payment starts.
 */
function CareBoxClaimReview({ pkg, items, address, deliveryArea, paymentsAvailable, submitting = false, onContinue }: ClaimReviewProps) {
  const uid = useId()
  const blockedReason = !paymentsAvailable
    ? 'CareBox can’t be ordered yet because payments are paused. Nothing will be charged.'
    : deliveryArea === 'not_serviceable'
      ? 'CareBox can’t be delivered to this pincode yet.'
      : !pkg.price.verified
        ? 'This box can’t be ordered until its price is confirmed.'
        : null
  return (
    <div className="flex flex-col gap-5">
      <h1 className="font-display text-2xl text-foreground">Review your CareBox</h1>
      <div className="grid gap-5 lg:grid-cols-[1.3fr_1fr]">
        <Panel aria-labelledby={`${uid}-items`} className="min-w-0">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 id={`${uid}-items`} className="font-display text-xl text-foreground">{pkg.name}</h2>
            <TierChip slug={pkg.slug}>{pkg.containsMenstrualProducts ? 'With menstrual care' : 'No menstrual products'}</TierChip>
          </div>
          <ul className="mt-4 divide-y divide-border text-sm">
            {items.map((item) => (
              <li key={`${item.name}-${item.variantLabel ?? ''}`} className="flex justify-between gap-3 py-2">
                <span className="text-foreground">
                  {item.name}
                  {item.variantLabel && <span className="text-muted-foreground"> · {item.variantLabel}</span>}
                </span>
                <span className="tabular-nums text-muted-foreground">×{item.quantity}</span>
              </li>
            ))}
          </ul>
          <div className="mt-4 flex flex-col gap-1 border-t border-border pt-4">
            <p className="text-sm font-medium text-foreground">Price</p>
            <PriceLine price={pkg.price} />
            <p className="text-caption text-muted-foreground">
              CareBox is an optional add-on to your plan. You’ll see the total before you pay.
            </p>
          </div>
        </Panel>

        <div className="flex min-w-0 flex-col gap-4">
          <Panel aria-labelledby={`${uid}-address`}>
            <h2 id={`${uid}-address`} className="flex items-center gap-2 text-sm font-medium text-foreground">
              <MapPin className="size-4" aria-hidden="true" />
              Deliver to
            </h2>
            <address className="mt-2 text-sm not-italic text-muted-foreground">
              {address.recipientName}
              <br />
              {address.lines.join(', ')}
              <br />
              {address.city}, {address.state} {address.pincode}
              <br />
              {address.phoneMasked}
            </address>
            <p className="mt-3 text-caption text-muted-foreground">{MEMBER_ADDRESS_ACCESS}</p>
          </Panel>

          {deliveryArea === 'not_serviceable' ? (
            <div className="flex gap-3 rounded-2xl border border-attention bg-attention/40 p-4 text-sm text-attention-foreground">
              <MapPinOff className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
              <div>
                <p className="font-medium">We don’t deliver CareBox to this pincode yet</p>
                <p>You won’t be charged. We’ll let you know if your area is added.</p>
              </div>
            </div>
          ) : deliveryArea === 'serviceable' ? (
            <p className="text-caption text-muted-foreground">We deliver CareBox to this pincode.</p>
          ) : (
            <p className="text-caption text-muted-foreground">{DELIVERY_AREA_PENDING_NOTE}</p>
          )}

          <Button size="lg" onClick={onContinue} disabled={submitting || blockedReason !== null} aria-describedby={blockedReason ? `${uid}-blocked` : undefined}>
            {submitting ? 'Starting payment…' : 'Continue to payment'}
          </Button>
          {blockedReason && (
            <p id={`${uid}-blocked`} className="text-caption text-muted-foreground">
              {blockedReason}
            </p>
          )}
        </div>
      </div>
    </div>
  )
}

export default CareBoxClaimReview
