import { ChevronRight } from 'lucide-react'
import WomanLineArt from '@/components/brand/WomanLineArt'
import { ORDER_STATUS_LABEL } from '../model/orderStatus'
import type { CareBoxOrderView } from '../types'
import { formatCareBoxDate } from './careboxFormat'

/** CareBox history (doc 03 §3.6). */
function CareBoxOrderHistory({ orders, onOpen }: { orders: CareBoxOrderView[]; onOpen?: (orderRef: string) => void }) {
  if (orders.length === 0) {
    return (
      <div className="flex flex-col items-center gap-3 rounded-2xl border border-dashed border-border p-10 text-center">
        <WomanLineArt variant="gentle-empty" className="h-32 w-auto text-primary" />
        <p className="text-body text-muted-foreground">Your CareBox history will appear here.</p>
      </div>
    )
  }
  const sorted = [...orders].sort((a, b) => b.createdAt.localeCompare(a.createdAt))
  return (
    <ul className="flex flex-col divide-y divide-border rounded-2xl border border-border bg-card">
      {sorted.map((o) => (
        <li key={o.orderRef}>
          <button
            type="button"
            onClick={() => onOpen?.(o.orderRef)}
            className="flex w-full items-center gap-4 px-5 py-4 text-left transition-colors hover:bg-muted/50 focus-visible:outline-2 focus-visible:outline-ring"
          >
            <div className="flex-1">
              <p className="font-medium text-foreground">{o.packageName}</p>
              <p className="text-caption text-muted-foreground">
                {o.orderRef} · {formatCareBoxDate(o.createdAt)}
              </p>
            </div>
            <span className="text-sm text-muted-foreground">{ORDER_STATUS_LABEL[o.status]}</span>
            <ChevronRight className="size-4 text-muted-foreground" aria-hidden="true" />
          </button>
        </li>
      ))}
    </ul>
  )
}

export default CareBoxOrderHistory
