import { EyeOff, ShieldCheck } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import { ORDER_STATUS_LABEL, ORDER_TRANSITIONS, TRANSITION_ACTION_LABEL, type OrderStatus } from '../model/orderStatus'
import type { CareBoxOrderView } from '../types'
import { Panel } from '../components/careboxUi'
import { formatCareBoxDate } from '../components/careboxFormat'
import { STAFF_ROLE_LABEL, type CareBoxStaffRole } from '../model/staffRoles'

export interface QueueOrder {
  orderRef: string
  packageName: string
  status: OrderStatus
  createdAt: string
  pincodeRegion: string
}

/** Order queue (doc 04 §3.4). */
export function AdminCareBoxOrderQueue({ orders, selected, onSelect }: { orders: QueueOrder[]; selected?: string; onSelect?: (ref: string) => void }) {
  return (
    <Panel className="overflow-x-auto p-0 sm:p-0">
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
          {orders.map((o) => (
            <tr key={o.orderRef} className={cn('border-b border-border last:border-0', selected === o.orderRef && 'bg-accent/50')}>
              <td className="px-4 py-2.5">
                <button type="button" className="whitespace-nowrap font-mono text-primary underline-offset-4 hover:underline" onClick={() => onSelect?.(o.orderRef)}>
                  {o.orderRef}
                </button>
              </td>
              <td className="px-4 py-2.5 text-foreground">{o.packageName}</td>
              <td className="px-4 py-2.5 text-muted-foreground">{ORDER_STATUS_LABEL[o.status]}</td>
              <td className="px-4 py-2.5 text-muted-foreground">{formatCareBoxDate(o.createdAt)}</td>
              <td className="px-4 py-2.5 text-muted-foreground">{o.pincodeRegion}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </Panel>
  )
}

/**
 * Order detail (doc 04 §3.4). Actions are exactly the transitions the state
 * machine allows; in the prototype they are not connected. What each role
 * sees follows doc 04 §2.2: full address and gift message for fulfilment
 * only; masked address for support; no personal data for finance. Raw
 * preferences are never shown here — only the resolved items.
 */
export function AdminCareBoxOrderDetail({ order, role, giftMessage }: { order: CareBoxOrderView; role: CareBoxStaffRole; giftMessage?: string }) {
  const actions = ORDER_TRANSITIONS[order.status]
  const canAct = role === 'carebox_fulfilment'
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
        <Panel aria-label="Items to pack">
          <h3 className="text-sm font-medium text-foreground">Items (packing slip)</h3>
          <ul className="mt-2 flex flex-col gap-1 text-sm">
            {order.items.map((i) => (
              <li key={`${i.name}-${i.variantLabel ?? ''}`} className="text-foreground">
                {i.name}
                {i.variantLabel && <span className="text-muted-foreground"> · {i.variantLabel}</span>} ×{i.quantity}
              </li>
            ))}
          </ul>
          <p className="mt-3 flex items-center gap-1.5 text-caption text-muted-foreground">
            <EyeOff className="size-3.5" aria-hidden="true" />
            Member preferences are never shown to staff.
          </p>
        </Panel>
        <Panel aria-label="Delivery">
          <h3 className="text-sm font-medium text-foreground">Delivery</h3>
          {role === 'carebox_finance' ? (
            <p className="mt-2 text-sm text-muted-foreground">Not visible to this role.</p>
          ) : (
            <address className="mt-2 text-sm not-italic text-muted-foreground">
              {role === 'carebox_fulfilment'
                ? `${order.address.recipientName}, ${order.address.lines.join(', ')}, ${order.address.city}, ${order.address.state} ${order.address.pincode}`
                : `${order.address.recipientName.charAt(0)}•••• · ${order.address.city}, ${order.address.state} ${order.address.pincode.slice(0, 3)}•••`}
            </address>
          )}
          {role === 'carebox_fulfilment' && giftMessage && (
            <p className="mt-2 rounded-lg bg-muted p-2 text-caption text-foreground">Gift card: “{giftMessage}”</p>
          )}
        </Panel>
      </div>

      <Panel aria-label="Order actions">
        <h3 className="text-sm font-medium text-foreground">
          Status: {ORDER_STATUS_LABEL[order.status]}
        </h3>
        {actions.length === 0 ? (
          <p className="mt-2 text-caption text-muted-foreground">No further actions for this order.</p>
        ) : (
          <div className="mt-3 flex flex-wrap gap-2">
            {actions.map((to) => (
              <Button key={to} variant={to === 'cancelled' || to === 'failed' ? 'outline' : 'default'} size="sm" disabled title="Prototype — not connected">
                {TRANSITION_ACTION_LABEL[to]}
              </Button>
            ))}
          </div>
        )}
        <p className="mt-2 text-caption text-muted-foreground">
          {canAct ? 'Prototype: actions are not connected to any backend.' : `${STAFF_ROLE_LABEL[role]} can't change order status.`}
        </p>
      </Panel>
    </div>
  )
}
