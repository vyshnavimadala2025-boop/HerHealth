import { CATEGORY_LABEL } from '../types'
import { ScrollRegion, StockCell } from '../components/careboxUi'
import { formatCareBoxDate } from '../components/careboxFormat'
import type { CatalogProductRow } from './AdminCareBoxCatalog'

/** Inventory (doc 04 §3.5): stock per SKU with reorder and FEFO expiry. */
export function AdminCareBoxInventory({ products }: { products: CatalogProductRow[] }) {
  return (
    <div className="flex flex-col gap-4">
      <ScrollRegion label="Stock levels">
        <table className="w-full min-w-[560px] text-sm">
          <caption className="sr-only">Stock levels</caption>
          <thead className="border-b border-border text-left text-caption text-muted-foreground">
            <tr>
              {['SKU', 'Product', 'Category', 'On hand', 'Reorder at', 'Next expiry (FEFO)'].map((h) => (
                <th key={h} scope="col" className="px-4 py-2.5 font-medium">{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {products.map((p) => (
              <tr key={p.sku} className="border-b border-border last:border-0">
                <td className="px-4 py-2.5 font-mono text-caption">{p.sku}</td>
                <td className="px-4 py-2.5 text-foreground">{p.name} <span className="text-muted-foreground">{p.variants !== '—' ? `· ${p.variants}` : ''}</span></td>
                <td className="px-4 py-2.5 text-muted-foreground">{CATEGORY_LABEL[p.category]}</td>
                <StockCell onHand={p.onHand} reorderLevel={p.reorderLevel} />
                <td className="px-4 py-2.5 tabular-nums text-muted-foreground">{p.reorderLevel}</td>
                <td className="px-4 py-2.5 text-muted-foreground">{p.nextExpiry ?? '—'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </ScrollRegion>
      <p className="text-caption text-muted-foreground">
        Stock in, stock out and adjustments are recorded as an append-only ledger. Adjustments always need a reason.
      </p>
    </div>
  )
}

const ANALYTICS: { metric: string; definition: string }[] = [
  { metric: 'Total orders', definition: 'Orders created in the range; cancellations before processing shown separately.' },
  { metric: 'Orders by package', definition: 'Count per package and version.' },
  { metric: 'Fulfilment rate', definition: 'Delivered ÷ orders past processing.' },
  { metric: 'Delivery failures', definition: 'Failed ÷ dispatched, by reason and partner.' },
  { metric: 'Product demand', definition: 'Units per SKU from order items. Cells under 5 are suppressed.' },
  { metric: 'Inventory consumption', definition: 'Issue movements per SKU; days of cover.' },
  { metric: 'Gross margin', definition: 'Revenue − product − packaging − shipping − payment fees − handling (doc 08).' },
  { metric: 'Claim rate', definition: 'Claimed ÷ issued entitlements.' },
]

/** Analytics (doc 04 §3.7): all values unavailable until real data exists. */
export function AdminCareBoxAnalytics() {
  return (
    <ScrollRegion label="CareBox analytics">
      <table className="w-full min-w-[480px] text-sm">
        <caption className="sr-only">CareBox analytics</caption>
        <thead className="border-b border-border text-left text-caption text-muted-foreground">
          <tr>
            <th scope="col" className="px-4 py-2.5 font-medium">Metric</th>
            <th scope="col" className="px-4 py-2.5 font-medium">Value</th>
            <th scope="col" className="px-4 py-2.5 font-medium">Definition</th>
          </tr>
        </thead>
        <tbody>
          {ANALYTICS.map((a) => (
            <tr key={a.metric} className="border-b border-border last:border-0 align-top">
              <td className="px-4 py-2.5 font-medium text-foreground">{a.metric}</td>
              <td className="px-4 py-2.5 text-muted-foreground">
                <span aria-hidden="true">—</span>
                <span className="sr-only">Not available</span>
              </td>
              <td className="px-4 py-2.5 text-muted-foreground">{a.definition}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </ScrollRegion>
  )
}

export interface AuditRow {
  at: string
  actorRole: string
  action: string
  detail: string
}

/** Audit log (doc 04 §3.8): read-only, including every sensitive-preference view. */
export function AdminCareBoxAudit({ rows }: { rows: AuditRow[] }) {
  return (
    <ScrollRegion label="CareBox audit log">
      <table className="w-full min-w-[560px] text-sm">
        <caption className="sr-only">CareBox audit log</caption>
        <thead className="border-b border-border text-left text-caption text-muted-foreground">
          <tr>
            {['When', 'Role', 'Action', 'Detail'].map((h) => (
              <th key={h} scope="col" className="px-4 py-2.5 font-medium">{h}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={`${r.at}-${r.action}`} className="border-b border-border last:border-0">
              <td className="px-4 py-2.5 whitespace-nowrap text-muted-foreground">{formatCareBoxDate(r.at)}</td>
              <td className="px-4 py-2.5 font-mono text-caption">{r.actorRole}</td>
              <td className={`px-4 py-2.5 ${r.action === 'view_preferences' ? 'font-medium text-attention-foreground' : 'text-foreground'}`}>{r.action}</td>
              <td className="px-4 py-2.5 text-muted-foreground">{r.detail}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </ScrollRegion>
  )
}
