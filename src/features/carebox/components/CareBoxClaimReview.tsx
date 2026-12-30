import { MapPin } from 'lucide-react'
import { Button } from '@/components/ui/button'
import type { AddressSnapshot, CareBoxPackage, OrderItemSnapshot } from '../types'
import { Panel, TierChip } from './careboxUi'

interface ClaimReviewProps {
  pkg: CareBoxPackage
  /** Items resolved server-side from preferences into SKUs. */
  items: OrderItemSnapshot[]
  address: AddressSnapshot
  /** Included benefits cost nothing extra; add-ons show only a server-computed total. */
  priceNote: string
  submitting?: boolean
  onConfirm?: () => void
}

/** Claim review and confirm (doc 03 §3.7). The server re-verifies everything on confirm. */
function CareBoxClaimReview({ pkg, items, address, priceNote, submitting = false, onConfirm }: ClaimReviewProps) {
  return (
    <div className="grid gap-5 lg:grid-cols-[1.3fr_1fr]">
      <Panel aria-labelledby="claim-items">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 id="claim-items" className="font-display text-xl text-foreground">{pkg.name}</h2>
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
      </Panel>
      <div className="flex flex-col gap-4">
        <Panel aria-labelledby="claim-address">
          <h2 id="claim-address" className="flex items-center gap-2 text-sm font-medium text-foreground">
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
        </Panel>
        <p className="text-caption text-muted-foreground">{priceNote}</p>
        <Button size="lg" onClick={onConfirm} disabled={submitting}>
          {submitting ? 'Confirming…' : 'Confirm claim'}
        </Button>
      </div>
    </div>
  )
}

export default CareBoxClaimReview
