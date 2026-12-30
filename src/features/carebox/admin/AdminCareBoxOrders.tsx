import { useId } from 'react'
import { EyeOff, ShieldCheck } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import { ORDER_STATUS_LABEL, ORDER_TRANSITIONS, TRANSITION_ACTION_LABEL, type OrderStatus } from '../model/orderStatus'
import type { CareBoxOrderView } from '../types'
import { Panel, ScrollRegion } from '../components/careboxUi'
import { STAFF_PREFERENCE_NOTICE } from '../components/careboxCopy'
import AdminCareBoxPrivacyViewer from './AdminCareBoxPrivacyViewer'
import type { CareBoxPreferences, PackageSlug } from '../model/preferences'
import { formatCareBoxDate } from '../components/careboxFormat'
import { STAFF_ROLE_LABEL, type CareBoxStaffRole } from '../model/staffRoles'

export interface QueueOrder {
  orderRef: string
  packageSlug: PackageSlug
  packageName: string
  status: OrderStatus
  createdAt: string
  pincodeRegion: string
}

/** Order queue (doc 04 §3.4). */
export function AdminCareBoxOrderQueue({ orders, selected, onSelect }: { orders: QueueOrder[]; selected?: string; onSelect?: (ref: string) => void }) {
  return (
    <ScrollRegion label="CareBox order queue">
      <table className="w-full min-w-[560px] text-sm">
        <caption className="sr-only">CareBox order queue</caption>
        <thead className="border-b border-border text-left text-caption text-muted-foreground">
          <tr>
            {['Order', 'Package', 'Status', 'Created', 'Region'].map((h) => (
              <th key={h} scope="col" className="px-4 py-2.5 font-medium">{h}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {orders.map((o) => {
            const isSelected = selected === o.orderRef
            return (
            <tr key={o.orderRef} className={cn('border-b border-border last:border-0', isSelected && 'bg-accent/50 font-semibold')}>
              <td className={cn('px-4 py-2.5', isSelected && 'shadow-[inset_4px_0_0_var(--primary)]')}>
                <button
                  type="button"
                  aria-current={isSelected ? 'true' : undefined}
                  className={cn(
                    'whitespace-nowrap font-mono underline-offset-4 hover:underline',
                    isSelected ? 'text-foreground underline' : 'text-primary',
                  )}
                  onClick={() => onSelect?.(o.orderRef)}
                >
                  {o.orderRef}
                  {isSelected && <span className="sr-only"> (selected)</span>}
                </button>
              </td>
              <td className="px-4 py-2.5 text-foreground">{o.packageName}</td>
              <td className="px-4 py-2.5 text-muted-foreground">{ORDER_STATUS_LABEL[o.status]}</td>
              <td className="px-4 py-2.5 text-muted-foreground">{formatCareBoxDate(o.createdAt)}</td>
              <td className="px-4 py-2.5 text-muted-foreground">{o.pincodeRegion}</td>
            </tr>
            )
          })}
        </tbody>
      </table>
    </ScrollRegion>
  )
}

/**
 * Order detail (doc 04 §3.4). Actions are exactly the transitions the state
 * machine allows; in the prototype they are not connected, and only
 * fulfilment sees them. What each role sees follows doc 04 §2.2: full address
 * and the personal note card for fulfilment only; masked address for support;
 * no personal data for finance. Raw preferences are never shown here — only
 * the resolved items. The personal note card exists only on Signature orders
 * and always goes in the member's own box (no gifting in the pilot, D2).
 */
export function AdminCareBoxOrderDetail({
  order,
  role,
  personalNote,
  preferences,
}: {
  order: CareBoxOrderView
  role: CareBoxStaffRole
  personalNote?: string
  /** Raw answers; rendered only for the privacy role, behind a recorded reason. */
  preferences?: CareBoxPreferences
}) {
  const uid = useId()
  const actions = ORDER_TRANSITIONS[order.status]
  const canAct = role === 'carebox_fulfilment'
  const showNote = canAct && order.packageSlug === 'signature' && !!personalNote

  // The privacy role has no access to orders, items, addresses or notes (doc 04 §2.2):
  // only the member's raw answers, behind a recorded reason.
  if (role === 'carebox_privacy') {
    return preferences ? (
      <AdminCareBoxPrivacyViewer preferences={preferences} />
    ) : (
      <p className="text-caption text-muted-foreground">No preferences on record for this member.</p>
    )
  }

  return (
    <div className="flex flex-col gap-4">
      <Panel className="flex gap-3 bg-support/30" aria-label="Entitlement verification">
        <ShieldCheck className="mt-0.5 size-4 shrink-0 text-support-foreground" aria-hidden="true" />
        <p className="text-sm text-foreground">
          Entitlement verification would show the verified subscription event, plan and period here. Not available in
          the prototype (subscriptions held).
        </p>
      </Panel>

      <div className="grid gap-4 md:grid-cols-2">
        <Panel aria-labelledby={`${uid}-items`}>
          <h2 id={`${uid}-items`} className="text-sm font-medium text-foreground">Items (packing slip)</h2>
          <ul className="mt-2 flex flex-col gap-1 text-sm">
            {order.items.map((i) => (
              <li key={`${i.name}-${i.variantLabel ?? ''}`} className="text-foreground">
                {i.name}
                {i.variantLabel && <span className="text-muted-foreground"> · {i.variantLabel}</span>} ×{i.quantity}
              </li>
            ))}
          </ul>
          <p className="mt-3 flex items-start gap-1.5 text-caption text-muted-foreground">
            <EyeOff className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
            {STAFF_PREFERENCE_NOTICE}
          </p>
        </Panel>
        <Panel aria-labelledby={`${uid}-delivery`}>
          <h2 id={`${uid}-delivery`} className="text-sm font-medium text-foreground">Delivery</h2>
          {role === 'carebox_finance' ? (
            <p className="mt-2 text-sm text-muted-foreground">Not visible to this role.</p>
          ) : (
            <address className="mt-2 text-sm not-italic text-muted-foreground">
              {role === 'carebox_fulfilment'
                ? `${order.address.recipientName}, ${order.address.lines.join(', ')}, ${order.address.city}, ${order.address.state} ${order.address.pincode}`
                : `${order.address.recipientName.charAt(0)}•••• · ${order.address.city}, ${order.address.state} ${order.address.pincode.slice(0, 3)}•••`}
            </address>
          )}
          {showNote && (
            <p className="mt-2 rounded-lg bg-muted p-2 text-caption text-foreground">
              Personal note card (member’s own box): “{personalNote}”
            </p>
          )}
        </Panel>
      </div>

      <Panel aria-labelledby={`${uid}-status`}>
        <h2 id={`${uid}-status`} className="text-sm font-medium text-foreground">
          Status: {ORDER_STATUS_LABEL[order.status]}
        </h2>
        {canAct && actions.length === 0 && <p className="mt-2 text-caption text-muted-foreground">No further actions for this order.</p>}
        {canAct && actions.length > 0 && (
          <div className="mt-3 flex flex-wrap gap-2">
            {actions.map((to) => (
              <Button key={to} variant={to === 'cancelled' || to === 'failed' ? 'outline' : 'default'} size="sm" disabled aria-describedby={`${uid}-actions-note`}>
                {TRANSITION_ACTION_LABEL[to]}
              </Button>
            ))}
          </div>
        )}
        <p id={`${uid}-actions-note`} className="mt-2 text-caption text-muted-foreground">
          {canAct ? 'Prototype: these actions are not connected to any backend.' : `${STAFF_ROLE_LABEL[role]} can't change order status.`}
        </p>
      </Panel>
    </div>
  )
}
