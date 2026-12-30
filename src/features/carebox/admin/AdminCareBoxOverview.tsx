import { AlertTriangle, CalendarClock, PackageX, RefreshCcw } from 'lucide-react'
import { Panel } from '../components/careboxUi'

export interface CareBoxKpis {
  /** null = not available; shown as "—", never as 0. */
  ordersThisWeek: number | null
  awaitingProcessing: number | null
  dispatched: number | null
  delivered: number | null
  failedLast30: number | null
}

export interface CareBoxAlerts {
  lowStock: string[]
  expiringSoon: string[]
  failedAwaitingDecision: string[]
  replacementsPending: string[]
}

const fmt = (n: number | null) => (n === null ? '—' : String(n))

/** Admin CareBox overview (doc 04 §3.1). */
function AdminCareBoxOverview({ kpis, alerts }: { kpis: CareBoxKpis; alerts: CareBoxAlerts }) {
  const tiles: [string, number | null][] = [
    ['Orders this week', kpis.ordersThisWeek],
    ['Awaiting processing', kpis.awaitingProcessing],
    ['Dispatched', kpis.dispatched],
    ['Delivered', kpis.delivered],
    ['Failed (30 days)', kpis.failedLast30],
  ]
  const alertGroups = [
    { icon: AlertTriangle, title: 'Low stock', items: alerts.lowStock },
    { icon: CalendarClock, title: 'Expiring soon', items: alerts.expiringSoon },
    { icon: PackageX, title: 'Failed deliveries awaiting a decision', items: alerts.failedAwaitingDecision },
    { icon: RefreshCcw, title: 'Replacement requests', items: alerts.replacementsPending },
  ]
  return (
    <div className="flex flex-col gap-5">
      <dl className="grid gap-3 sm:grid-cols-3 lg:grid-cols-5">
        {tiles.map(([label, value]) => (
          <div key={label} className="rounded-2xl border border-border bg-card p-4">
            <dt className="text-caption text-muted-foreground">{label}</dt>
            <dd className="mt-1 font-display text-2xl tabular-nums text-foreground">{fmt(value)}</dd>
          </div>
        ))}
      </dl>
      <div className="grid gap-4 md:grid-cols-2">
        {alertGroups.map(({ icon: Icon, title, items }) => (
          <Panel key={title} aria-label={title}>
            <h2 className="flex items-center gap-2 text-sm font-medium text-foreground">
              <Icon className="size-4 text-muted-foreground" aria-hidden="true" />
              {title}
              <span className="ml-auto rounded-full bg-muted px-2 text-caption tabular-nums text-muted-foreground">
                {items.length}
                <span className="sr-only">{items.length === 1 ? ' item' : ' items'}</span>
              </span>
            </h2>
            {items.length === 0 ? (
              <p className="mt-2 text-caption text-muted-foreground">Nothing needs attention.</p>
            ) : (
              <ul className="mt-2 flex flex-col gap-1 text-sm text-foreground">
                {items.map((i) => (
                  <li key={i}>{i}</li>
                ))}
              </ul>
            )}
          </Panel>
        ))}
      </div>
    </div>
  )
}

export default AdminCareBoxOverview
