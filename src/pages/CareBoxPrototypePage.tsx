import { useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { ArrowLeft, FlaskConical } from 'lucide-react'
import { cn } from '@/lib/utils'
import { getFeatureAvailability } from '@/features/featureAvailability/featureAvailability'
import CareBoxLanding from '@/features/carebox/components/CareBoxLanding'
import CareBoxPackageDetails from '@/features/carebox/components/CareBoxPackageDetails'
import CareBoxPreferenceStepper from '@/features/carebox/components/CareBoxPreferenceStepper'
import CareBoxBenefitCard from '@/features/carebox/components/CareBoxBenefitCard'
import CareBoxClaimReview from '@/features/carebox/components/CareBoxClaimReview'
import CareBoxOrderTracking from '@/features/carebox/components/CareBoxOrderTracking'
import CareBoxOrderHistory from '@/features/carebox/components/CareBoxOrderHistory'
import AdminCareBoxOverview from '@/features/carebox/admin/AdminCareBoxOverview'
import { AdminCareBoxPackages, AdminCareBoxProducts } from '@/features/carebox/admin/AdminCareBoxCatalog'
import { AdminCareBoxOrderDetail, AdminCareBoxOrderQueue } from '@/features/carebox/admin/AdminCareBoxOrders'
import { STAFF_ROLE_LABEL, type CareBoxStaffRole } from '@/features/carebox/model/staffRoles'
import { AdminCareBoxAnalytics, AdminCareBoxAudit, AdminCareBoxInventory } from '@/features/carebox/admin/AdminCareBoxOperations'
import {
  EXAMPLE_AUDIT,
  EXAMPLE_ORDERS,
  EXAMPLE_PACKAGES,
  EXAMPLE_PRODUCTS,
  EXAMPLE_QUEUE,
} from '@/features/carebox/prototype/illustrativeData'
import type { CareBoxPreferences, PackageSlug } from '@/features/carebox/model/preferences'

const MEMBER_SCREENS = [
  ['landing', 'Landing'],
  ['package', 'Package details'],
  ['preferences', 'Preferences'],
  ['benefit', 'Benefit'],
  ['claim', 'Claim review'],
  ['tracking', 'Order tracking'],
  ['history', 'History'],
] as const

const ADMIN_SCREENS = [
  ['admin-overview', 'Overview'],
  ['admin-products', 'Products'],
  ['admin-packages', 'Packages'],
  ['admin-orders', 'Orders'],
  ['admin-inventory', 'Inventory'],
  ['admin-analytics', 'Analytics'],
  ['admin-audit', 'Audit'],
] as const

type Screen = (typeof MEMBER_SCREENS)[number][0] | (typeof ADMIN_SCREENS)[number][0]
const ALL = [...MEMBER_SCREENS, ...ADMIN_SCREENS].map(([k]) => k) as Screen[]

/**
 * SIRILA CareBox — Stage 2 UI prototype (docs/product/carebox/10 §2).
 * Development builds only (route registered behind import.meta.env.DEV).
 * Illustrative data, no backend calls, no prices. CareBox itself stays
 * 'disabled' in featureAvailability.ts and no /carebox route exists.
 */
function CareBoxPrototypePage() {
  const [params, setParams] = useSearchParams()
  const raw = params.get('screen') as Screen | null
  const screen: Screen = raw && ALL.includes(raw) ? raw : 'landing'
  const go = (next: Screen) => setParams({ screen: next }, { replace: false })
  const [packageSlug, setPackageSlug] = useState<PackageSlug>('comfort')
  const [savedPrefs, setSavedPrefs] = useState<CareBoxPreferences | null>(null)
  const [role, setRole] = useState<CareBoxStaffRole>('carebox_fulfilment')
  const [selectedRef, setSelectedRef] = useState('CB-EXAMPLE2')
  const pkg = EXAMPLE_PACKAGES.find((p) => p.slug === packageSlug)!
  const order = EXAMPLE_ORDERS[0]
  const isAdmin = screen.startsWith('admin-')

  const nav = (title: string, items: readonly (readonly [Screen, string])[]) => (
    <div className="flex flex-col gap-1.5">
      <p className="text-caption font-medium text-muted-foreground">{title}</p>
      <div className="flex flex-wrap gap-1.5">
        {items.map(([key, label]) => (
          <button
            key={key}
            type="button"
            aria-current={screen === key ? 'page' : undefined}
            onClick={() => go(key)}
            className={cn(
              'rounded-full border px-3 py-1 text-sm transition-colors',
              screen === key ? 'border-primary bg-primary text-primary-foreground' : 'border-border bg-card text-foreground hover:bg-muted',
            )}
          >
            {label}
          </button>
        ))}
      </div>
    </div>
  )

  return (
    <main className="mx-auto flex w-full max-w-6xl flex-col gap-6 px-4 py-8 sm:px-6">
      <Link to="/design-system" className="flex w-fit items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-4" aria-hidden="true" />
        Design system
      </Link>

      <div role="note" className="flex flex-wrap items-start gap-3 rounded-2xl border border-attention bg-attention/40 p-4 text-sm text-attention-foreground">
        <FlaskConical className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
        <div>
          <p className="font-medium">CareBox prototype · Illustrative example — not real data</p>
          <p>
            No backend, no prices, no real products or people. Feature flag: <code>carebox</code> ={' '}
            <code>{getFeatureAvailability('carebox')}</code>; payments: <code>{getFeatureAvailability('payments')}</code>.
            Development builds only.
          </p>
        </div>
      </div>

      <div className="flex flex-col gap-3 rounded-2xl border border-border bg-card p-4">
        {nav('Member experience', MEMBER_SCREENS)}
        {nav('Admin', ADMIN_SCREENS)}
      </div>

      {isAdmin && (
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-3">
          <h1 className="font-display text-2xl text-foreground">Admin · CareBox</h1>
          {screen === 'admin-orders' && (
            <label className="flex items-center gap-2 text-sm text-muted-foreground">
              Viewing as
              <select
                className="h-9 rounded-lg border border-input bg-card px-2 text-foreground"
                value={role}
                onChange={(e) => setRole(e.target.value as CareBoxStaffRole)}
              >
                {(Object.keys(STAFF_ROLE_LABEL) as CareBoxStaffRole[]).map((r) => (
                  <option key={r} value={r}>{STAFF_ROLE_LABEL[r]}</option>
                ))}
              </select>
            </label>
          )}
        </div>
      )}

      {screen === 'landing' && (
        <CareBoxLanding
          packages={EXAMPLE_PACKAGES}
          cta="none"
          notYetAvailable
          onViewPackage={(slug) => {
            setPackageSlug(slug)
            go('package')
          }}
        />
      )}
      {screen === 'package' && (
        <div className="flex flex-col gap-4">
          <div className="flex flex-wrap gap-2" role="group" aria-label="Choose package">
            {EXAMPLE_PACKAGES.map((p) => (
              <button
                key={p.slug}
                type="button"
                aria-pressed={p.slug === packageSlug}
                onClick={() => setPackageSlug(p.slug)}
                className={cn('rounded-full border px-3 py-1 text-sm', p.slug === packageSlug ? 'border-primary bg-accent' : 'border-border')}
              >
                {p.name}
              </button>
            ))}
          </div>
          <CareBoxPackageDetails pkg={pkg} packages={EXAMPLE_PACKAGES} />
        </div>
      )}
      {screen === 'preferences' && (
        <div className="mx-auto w-full max-w-2xl">
          {savedPrefs ? (
            <div role="status" className="flex flex-col gap-3 rounded-2xl border border-border bg-card p-6">
              <p className="font-display text-xl text-foreground">Preferences saved (prototype)</p>
              <p className="text-sm text-muted-foreground">Nothing was sent anywhere. This is what would be stored:</p>
              <pre className="overflow-x-auto rounded-xl bg-muted p-3 text-caption">{JSON.stringify(savedPrefs, null, 2)}</pre>
              <button type="button" className="w-fit text-sm text-primary underline" onClick={() => setSavedPrefs(null)}>
                Start again
              </button>
            </div>
          ) : (
            <CareBoxPreferenceStepper allowedTiers={['mini', 'comfort', 'signature']} onSave={(p) => setSavedPrefs(p)} onDelete={() => setSavedPrefs(null)} />
          )}
        </div>
      )}
      {screen === 'benefit' && (
        <div className="flex flex-col gap-3">
          <p className="text-caption text-muted-foreground">Each state the benefit card can show:</p>
          <CareBoxBenefitCard state={{ kind: 'available', packageName: 'Comfort CareBox', periodStart: '2027-03-01T00:00:00Z', claimDeadline: '2027-03-31T00:00:00Z' }} />
          <CareBoxBenefitCard state={{ kind: 'claimed', claimedAt: '2027-03-04T09:30:00Z', orderRef: 'CB-EXAMPLE2', orderStatus: 'dispatched' }} />
          <CareBoxBenefitCard state={{ kind: 'eligible_pending' }} />
          <CareBoxBenefitCard state={{ kind: 'not_eligible' }} />
          <CareBoxBenefitCard state={{ kind: 'expired', claimDeadline: '2027-02-28T00:00:00Z' }} />
          <CareBoxBenefitCard state={{ kind: 'error' }} />
        </div>
      )}
      {screen === 'claim' && (
        <CareBoxClaimReview
          pkg={EXAMPLE_PACKAGES[1]}
          items={order.items}
          address={order.address}
          priceNote="Included with your plan — no extra charge. (Add-on pricing would be calculated by the server and shown here.)"
        />
      )}
      {screen === 'tracking' && <CareBoxOrderTracking order={order} />}
      {screen === 'history' && (
        <div className="flex flex-col gap-6">
          <CareBoxOrderHistory orders={EXAMPLE_ORDERS} onOpen={() => go('tracking')} />
          <div>
            <p className="mb-2 text-caption text-muted-foreground">Empty state:</p>
            <CareBoxOrderHistory orders={[]} />
          </div>
        </div>
      )}

      {screen === 'admin-overview' && (
        <AdminCareBoxOverview
          kpis={{ ordersThisWeek: 4, awaitingProcessing: 1, dispatched: 1, delivered: null, failedLast30: 1 }}
          alerts={{
            lowStock: ['EX-PAD-L-N · Sanitary pads, Large · Night', 'EX-HWB · Hot water bag'],
            expiringSoon: [],
            failedAwaitingDecision: ['CB-EXAMPLE3 · address issue'],
            replacementsPending: [],
          }}
        />
      )}
      {screen === 'admin-products' && <AdminCareBoxProducts products={EXAMPLE_PRODUCTS} />}
      {screen === 'admin-packages' && <AdminCareBoxPackages packages={EXAMPLE_PACKAGES} />}
      {screen === 'admin-orders' && (
        <div className="flex flex-col gap-4">
          <AdminCareBoxOrderQueue orders={EXAMPLE_QUEUE} selected={selectedRef} onSelect={setSelectedRef} />
          <AdminCareBoxOrderDetail
            order={{ ...order, orderRef: selectedRef, status: EXAMPLE_QUEUE.find((q) => q.orderRef === selectedRef)?.status ?? order.status }}
            role={role}
            giftMessage="Example gift message"
          />
        </div>
      )}
      {screen === 'admin-inventory' && <AdminCareBoxInventory products={EXAMPLE_PRODUCTS} />}
      {screen === 'admin-analytics' && <AdminCareBoxAnalytics />}
      {screen === 'admin-audit' && <AdminCareBoxAudit rows={EXAMPLE_AUDIT} />}
    </main>
  )
}

export default CareBoxPrototypePage
