import { BadgeCheck, CircleDashed } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { CATEGORY_LABEL, type CareBoxPackage, type ProductCategory } from '../types'
import { Panel, PriceLine, TierChip } from '../components/careboxUi'

export interface CatalogProductRow {
  sku: string
  name: string
  category: ProductCategory
  variants: string
  verified: boolean
  active: boolean
  onHand: number
  reorderLevel: number
  nextExpiry: string | null
}

/** Products (doc 04 §3.2). Unverified products cannot be active or used in packages. */
export function AdminCareBoxProducts({ products }: { products: CatalogProductRow[] }) {
  return (
    <Panel className="overflow-x-auto p-0 sm:p-0">
      <table className="w-full min-w-[640px] text-sm">
        <caption className="sr-only">CareBox products</caption>
        <thead className="border-b border-border text-left text-caption text-muted-foreground">
          <tr>
            {['SKU', 'Product', 'Category', 'Variant', 'Verification', 'Status', 'On hand', 'Next expiry'].map((h) => (
              <th key={h} scope="col" className="px-4 py-2.5 font-medium">{h}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {products.map((p) => (
            <tr key={p.sku} className="border-b border-border last:border-0">
              <td className="px-4 py-2.5 font-mono text-caption">{p.sku}</td>
              <td className="px-4 py-2.5 text-foreground">{p.name}</td>
              <td className="px-4 py-2.5 text-muted-foreground">{CATEGORY_LABEL[p.category]}</td>
              <td className="px-4 py-2.5 text-muted-foreground">{p.variants}</td>
              <td className="px-4 py-2.5">
                {p.verified ? (
                  <span className="inline-flex items-center gap-1 text-support-foreground"><BadgeCheck className="size-4" aria-hidden="true" />Verified</span>
                ) : (
                  <span className="inline-flex items-center gap-1 text-muted-foreground"><CircleDashed className="size-4" aria-hidden="true" />Needs verification</span>
                )}
              </td>
              <td className="px-4 py-2.5">{p.active ? <Badge variant="secondary">Active</Badge> : <Badge variant="outline">Inactive</Badge>}</td>
              <td className={`px-4 py-2.5 tabular-nums ${p.onHand < p.reorderLevel ? 'font-medium text-destructive' : 'text-foreground'}`}>
                {p.onHand}
                {p.onHand < p.reorderLevel && <span className="sr-only"> (below reorder level {p.reorderLevel})</span>}
              </td>
              <td className="px-4 py-2.5 text-muted-foreground">{p.nextExpiry ?? '—'}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </Panel>
  )
}

/** Packages (doc 04 §3.3): read-only composition view in the prototype. */
export function AdminCareBoxPackages({ packages }: { packages: CareBoxPackage[] }) {
  return (
    <div className="grid gap-4 md:grid-cols-2">
      {packages.map((pkg) => (
        <Panel key={pkg.slug} aria-label={pkg.name}>
          <div className="flex items-center justify-between gap-2">
            <h3 className="font-display text-lg text-foreground">{pkg.name}</h3>
            <TierChip slug={pkg.slug}>v1 · draft</TierChip>
          </div>
          {pkg.includesPackage && <p className="text-caption text-muted-foreground">Includes all slots of {pkg.includesPackage}</p>}
          <ul className="mt-3 flex flex-col gap-1 text-sm">
            {pkg.items.map((item) => (
              <li key={item.name} className="flex justify-between gap-2">
                <span className="text-foreground">{item.name}</span>
                <span className="text-muted-foreground">{item.personalisable ? 'Preference-matched' : 'Fixed'}</span>
              </li>
            ))}
          </ul>
          <div className="mt-3 border-t border-border pt-3">
            <PriceLine price={pkg.price} />
            <p className="text-caption text-muted-foreground">Plan eligibility: not configured (subscriptions held).</p>
          </div>
        </Panel>
      ))}
    </div>
  )
}
