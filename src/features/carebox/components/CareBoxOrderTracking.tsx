import { AlertCircle, Check, Circle, LifeBuoy } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import { ORDER_STATUS_LABEL, buildTimeline } from '../model/orderStatus'
import type { CareBoxOrderView } from '../types'
import { Panel } from './careboxUi'
import { SUPPORT_PENDING_NOTE } from './careboxCopy'
import { formatCareBoxDate } from './careboxFormat'

const EXCEPTION_COPY: Partial<Record<CareBoxOrderView['status'], string>> = {
  failed: 'The courier couldn’t deliver your box. We’ll arrange the next step and let you know.',
  returned: 'Your box came back to us. We’ll be in touch about what happens next.',
  replacement_required: 'We’re sending you a replacement. It will appear as a new order.',
  cancelled: 'This order was cancelled.',
  refunded: 'This order was refunded.',
}

/** Order tracking (doc 03 §3.5). Shows recorded events only — never estimated dates. */
function CareBoxOrderTracking({ order, onSupport }: { order: CareBoxOrderView; onSupport?: () => void }) {
  const { steps, exception } = buildTimeline(order.events)
  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <p className="eyebrow text-muted-foreground">Order {order.orderRef}</p>
          <h1 className="font-display text-2xl text-foreground">{order.packageName}</h1>
          <p className="text-caption text-muted-foreground">Ordered {formatCareBoxDate(order.createdAt)}</p>
        </div>
        <span className="rounded-full bg-accent px-3 py-1 text-sm text-accent-foreground">{ORDER_STATUS_LABEL[order.status]}</span>
      </div>

      {exception && (
        <div role="status" className="flex gap-3 rounded-2xl border border-attention bg-attention/40 p-4 text-sm text-attention-foreground">
          <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          <p>{EXCEPTION_COPY[exception.toStatus]}</p>
        </div>
      )}

      <Panel aria-labelledby="order-progress">
        <h2 id="order-progress" className="sr-only">Progress</h2>
        <ol className="flex flex-col gap-4 sm:flex-row sm:gap-0">
          {steps.map((step) => (
            <li key={step.key} className="flex flex-1 items-start gap-3 sm:flex-col sm:items-center sm:text-center">
              <span
                className={cn(
                  'flex size-8 shrink-0 items-center justify-center rounded-full border',
                  step.state === 'done' && 'border-primary bg-primary text-primary-foreground',
                  step.state === 'current' && 'border-primary bg-accent text-accent-foreground',
                  step.state === 'upcoming' && 'border-border text-muted-foreground',
                )}
              >
                {step.state === 'done' ? <Check className="size-4" aria-hidden="true" /> : <Circle className="size-2.5 fill-current" aria-hidden="true" />}
              </span>
              <div>
                <p className={cn('text-sm', step.state === 'upcoming' ? 'text-muted-foreground' : 'font-medium text-foreground')}>
                  {step.label}
                  <span className="sr-only">
                    {step.state === 'done' ? ' — complete' : step.state === 'current' ? ' — current step' : ' — not yet'}
                  </span>
                </p>
                {step.occurredAt && <p className="text-caption text-muted-foreground">{formatCareBoxDate(step.occurredAt)}</p>}
              </div>
            </li>
          ))}
        </ol>
      </Panel>

      <div className="grid gap-4 md:grid-cols-2">
        <Panel aria-labelledby="order-dispatch">
          <h2 id="order-dispatch" className="text-sm font-medium text-foreground">Dispatch</h2>
          {order.trackingRef ? (
            <dl className="mt-2 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm">
              <dt className="text-muted-foreground">Courier</dt>
              <dd className="text-foreground">{order.courier ?? '—'}</dd>
              <dt className="text-muted-foreground">Tracking reference</dt>
              <dd className="font-mono text-foreground">{order.trackingRef}</dd>
            </dl>
          ) : (
            <p className="mt-2 text-sm text-muted-foreground">Tracking details will appear here once your box is dispatched.</p>
          )}
        </Panel>
        <Panel aria-labelledby="order-address">
          <h2 id="order-address" className="text-sm font-medium text-foreground">Delivery address</h2>
          <address className="mt-2 text-sm not-italic text-muted-foreground">
            {order.address.recipientName}, {order.address.lines.join(', ')}, {order.address.city}, {order.address.state}{' '}
            {order.address.pincode} · {order.address.phoneMasked}
          </address>
        </Panel>
      </div>

      <Panel aria-labelledby="order-items">
        <h2 id="order-items" className="text-sm font-medium text-foreground">In this box</h2>
        <ul className="mt-2 grid gap-1 text-sm sm:grid-cols-2">
          {order.items.map((item) => (
            <li key={`${item.name}-${item.variantLabel ?? ''}`} className="text-foreground">
              {item.name}
              {item.variantLabel && <span className="text-muted-foreground"> · {item.variantLabel}</span>}
              <span className="text-muted-foreground"> ×{item.quantity}</span>
            </li>
          ))}
        </ul>
      </Panel>

      {/* Without a support handler (channel undecided, doc 01 §10.2) the button is disabled and says why. */}
      <div className="flex flex-col gap-1.5">
        <Button variant="outline" className="w-fit" onClick={onSupport} disabled={!onSupport} aria-describedby={onSupport ? undefined : 'carebox-support-pending'}>
          <LifeBuoy className="size-4" aria-hidden="true" />
          Need help with this order?
        </Button>
        {!onSupport && (
          <p id="carebox-support-pending" className="text-caption text-muted-foreground">
            {SUPPORT_PENDING_NOTE}
          </p>
        )}
      </div>
    </div>
  )
}

export default CareBoxOrderTracking
