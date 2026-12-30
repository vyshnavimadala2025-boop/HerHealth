import { useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { ArrowLeft, FlaskConical } from 'lucide-react'
import { cn } from '@/lib/utils'
import { getFeatureAvailability } from '@/features/featureAvailability/featureAvailability'
import CareBoxLanding from '@/features/carebox/components/CareBoxLanding'
import CareBoxPackageDetails from '@/features/carebox/components/CareBoxPackageDetails'
import CareBoxPreferenceStepper from '@/features/carebox/components/CareBoxPreferenceStepper'
import CareBoxBenefitCard from '@/features/carebox/components/CareBoxBenefitCard'
import CareBoxClaimReview, { type DeliveryAreaStatus } from '@/features/carebox/components/CareBoxClaimReview'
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
  EXAMPLE_PREFERENCES,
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

/**
 * Which screens a route shows:
 * - `all`: /design-system/carebox, member and admin screens together
 * - `member`: /carebox, inside the member AppShell
 * - `admin`: /admin/carebox, inside the AdminShell
 */
export type CareBoxPreviewMode = 'all' | 'member' | 'admin'

const SCREENS_FOR: Record<CareBoxPreviewMode, readonly Screen[]> = {
  all: [...MEMBER_SCREENS, ...ADMIN_SCREENS].map(([k]) => k),
  member: MEMBER_SCREENS.map(([k]) => k),
  admin: ADMIN_SCREENS.map(([k]) => k),
}

interface CareBoxPrototypePageProps {
  mode?: CareBoxPreviewMode
}

/**
 * SIRILA CareBox — Stage 2 UI prototype (docs/product/carebox/10 §2).
 * Development builds only: every route that renders it (/design-system/carebox,
 * /carebox, /admin/carebox) is registered behind import.meta.env.DEV, so
 * production builds contain none of it. Illustrative data, no backend
 * calls, no prices. CareBox itself stays 'disabled' in featureAvailability.ts.
 */
function CareBoxPrototypePage({ mode = 'all' }: CareBoxPrototypePageProps) {
  const [params, setParams] = useSearchParams()
  const raw = params.get('screen') as Screen | null
  const allowed = SCREENS_FOR[mode]
  const screen: Screen = raw && allowed.includes(raw) ? raw : allowed[0]
  const go = (next: Screen) => setParams({ screen: next }, { replace: false })
  const [packageSlug, setPackageSlug] = useState<PackageSlug>('comfort')
  const [savedPrefs, setSavedPrefs] = useState<CareBoxPreferences | null>(null)
  const [role, setRole] = useState<CareBoxStaffRole>('carebox_fulfilment')
  const [selectedRef, setSelectedRef] = useState('CB-EXAMPLE2')
  const [deliveryArea, setDeliveryArea] = useState<DeliveryAreaStatus>('unchecked')
  const pkg = EXAMPLE_PACKAGES.find((p) => p.slug === packageSlug)!
  const order = EXAMPLE_ORDERS[0]
  const isAdmin = screen.startsWith('admin-')
  const adminTitle = ADMIN_SCREENS.find(([key]) => key === screen)?.[1]
  const selectedQueue = EXAMPLE_QUEUE.find((q) => q.orderRef === selectedRef) ?? EXAMPLE_QUEUE[0]
  const paymentsAvailable = getFeatureAvailability('payments') === 'enabled'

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
              'min-h-9 rounded-full border px-3 py-1 text-sm transition-colors',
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
    // A <div>, not <main>: the AppShell already provides the page's single main landmark.
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-6 px-4 py-8 sm:px-6">
      {mode === 'all' && (
        <Link to="/design-system" className="flex w-fit items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
          <ArrowLeft className="size-4" aria-hidden="true" />
          Design system
        </Link>
      )}

      <div role="note" className="flex flex-wrap items-start gap-3 rounded-2xl border border-attention bg-attention/40 p-4 text-sm text-attention-foreground">
        <FlaskConical className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
        <div className="flex flex-col gap-1">
          <p className="font-medium">
            Illustrative preview · CareBox is {getFeatureAvailability('carebox')} · payments are {getFeatureAvailability('payments')}
          </p>
          <p>
            Illustrative example — not real data: no backend, no prices, no real products or people. Nothing you do
            here is saved or sent.
            Shown in development builds only.
          </p>
          {mode === 'all' && (
            <p>
              Also in the app: <Link to="/carebox" className="font-medium underline">member view</Link> ·{' '}
              <Link to="/admin/carebox" className="font-medium underline">admin view</Link>
            </p>
          )}
        </div>
      </div>

      <div className="flex flex-col gap-3 rounded-2xl border border-border bg-card p-4">
        {mode !== 'admin' && nav(mode === 'all' ? 'Member experience' : 'CareBox screens', MEMBER_SCREENS)}
        {mode !== 'member' && nav(mode === 'all' ? 'Admin' : 'CareBox admin screens', ADMIN_SCREENS)}
      </div>

      {isAdmin && (
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-3">
          <h1 className="font-display text-2xl text-foreground">CareBox admin · {adminTitle}</h1>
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
                className={cn('min-h-9 rounded-full border px-3 py-1 text-sm', p.slug === packageSlug ? 'border-primary bg-accent' : 'border-border')}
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
              <button type="button" className="min-h-9 w-fit text-sm text-primary underline" onClick={() => setSavedPrefs(null)}>
                Start again
              </button>
            </div>
          ) : (
            <CareBoxPreferenceStepper allowedTiers={['mini', 'comfort', 'signature']} onSave={(p) => setSavedPrefs(p)} onDelete={() => setSavedPrefs(null)} />
          )}
        </div>
      )}
      {screen === 'benefit' && (
        <div className="flex flex-col gap-6">
          <h1 className="font-display text-2xl text-foreground">Your CareBox</h1>
          <section aria-labelledby="benefit-pilot" className="flex flex-col gap-3">
            <div>
              <h2 id="benefit-pilot" className="text-lg font-medium text-foreground">Pilot: optional paid add-on</h2>
              <p className="text-caption text-muted-foreground">Each state the card can show during the pilot (doc 01 §10.1, D1).</p>
            </div>
            <CareBoxBenefitCard state={{ kind: 'addon_not_on_sale' }} />
            <CareBoxBenefitCard state={{ kind: 'addon_available' }} />
            <CareBoxBenefitCard state={{ kind: 'addon_limit_reached' }} />
            <CareBoxBenefitCard state={{ kind: 'addon_area_unavailable' }} />
            <CareBoxBenefitCard state={{ kind: 'error' }} />
          </section>
          <section aria-labelledby="benefit-hybrid" className="flex flex-col gap-3">
            <div>
              <h2 id="benefit-hybrid" className="text-lg font-medium text-foreground">Later hybrid phase (not in the pilot)</h2>
              <p className="text-caption text-muted-foreground">
                Only if some plans later include a box per period. Shown for design review, not offered in the pilot.
              </p>
            </div>
            <CareBoxBenefitCard state={{ kind: 'available', packageName: 'Comfort CareBox', periodStart: '2027-03-01T00:00:00Z', claimDeadline: '2027-03-31T00:00:00Z' }} />
            <CareBoxBenefitCard state={{ kind: 'claimed', claimedAt: '2027-03-04T09:30:00Z', orderRef: 'CB-EXAMPLE2', orderStatus: 'dispatched' }} />
            <CareBoxBenefitCard state={{ kind: 'eligible_pending' }} />
            <CareBoxBenefitCard state={{ kind: 'not_eligible' }} />
            <CareBoxBenefitCard state={{ kind: 'expired', claimDeadline: '2027-02-28T00:00:00Z' }} />
          </section>
        </div>
      )}
      {screen === 'claim' && (
        <div className="flex flex-col gap-4">
          <label className="flex w-fit items-center gap-2 text-sm text-muted-foreground">
            Delivery area example
            <select
              className="h-9 rounded-lg border border-input bg-card px-2 text-foreground"
              value={deliveryArea}
              onChange={(e) => setDeliveryArea(e.target.value as DeliveryAreaStatus)}
            >
              <option value="unchecked">Not decided yet (today)</option>
              <option value="serviceable">Pincode served</option>
              <option value="not_serviceable">Pincode not served</option>
            </select>
          </label>
          <CareBoxClaimReview
            pkg={EXAMPLE_PACKAGES[1]}
            items={order.items}
            address={order.address}
            deliveryArea={deliveryArea}
            paymentsAvailable={paymentsAvailable}
          />
        </div>
      )}
      {screen === 'tracking' && <CareBoxOrderTracking order={order} />}
      {screen === 'history' && (
        <div className="flex flex-col gap-6">
          <h1 className="font-display text-2xl text-foreground">Your CareBox orders</h1>
          <CareBoxOrderHistory orders={EXAMPLE_ORDERS} onOpen={() => go('tracking')} />
          <section aria-labelledby="history-empty">
            <h2 id="history-empty" className="mb-2 text-caption font-normal text-muted-foreground">Empty state example</h2>
            <CareBoxOrderHistory orders={[]} />
          </section>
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
            order={{
              ...order,
              orderRef: selectedQueue.orderRef,
              packageSlug: selectedQueue.packageSlug,
              packageName: selectedQueue.packageName,
              status: selectedQueue.status,
            }}
            role={role}
            personalNote={selectedQueue.packageSlug === 'signature' ? 'Example personal note' : undefined}
            preferences={EXAMPLE_PREFERENCES}
          />
        </div>
      )}
      {screen === 'admin-inventory' && <AdminCareBoxInventory products={EXAMPLE_PRODUCTS} />}
      {screen === 'admin-analytics' && <AdminCareBoxAnalytics />}
      {screen === 'admin-audit' && <AdminCareBoxAudit rows={EXAMPLE_AUDIT} />}
    </div>
  )
}

export default CareBoxPrototypePage
