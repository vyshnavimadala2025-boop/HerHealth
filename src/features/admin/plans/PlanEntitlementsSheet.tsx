import { useCallback, useEffect, useState } from 'react'
import { Loader2 } from 'lucide-react'
import { toast } from 'sonner'
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetDescription } from '@/components/ui/sheet'
import { Checkbox } from '@/components/ui/checkbox'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import Skeleton from '@/components/shared/Skeleton'
import {
  listAdminFeatures,
  listAdminPlanEntitlements,
  upsertAdminPlanEntitlement,
} from '@/features/admin/plans/adminPlansService'
import type { AdminFeature, AdminPlan, AdminPlanEntitlement } from '@/features/admin/plans/types'

type LoadStatus = 'loading' | 'ready' | 'error'

interface PlanEntitlementsSheetProps {
  /** null = closed. A real plan = open, editing that plan's entitlements. */
  plan: AdminPlan | null
  onOpenChange: (open: boolean) => void
  /** Called after any successful entitlement change, so the plan list's entitlement count can refresh. */
  onChanged: () => void
}

/**
 * Stage 5, Step 7: entitlement editing, deliberately a SEPARATE sheet from
 * PlanFormSheet (AdminPlansPage.tsx) — plan definition (name/price/etc.,
 * admin_update_plan) and entitlement grants (which features this plan
 * unlocks, admin_upsert_plan_entitlement) are two different RPCs writing
 * to two different tables, and keeping them visually and structurally
 * separate matches that: "Plan configuration" vs "Entitlement
 * configuration" are never edited in the same form.
 *
 * Every feature in the catalog is listed by its stable `key`
 * (FeatureId — entitlements.ts, unchanged by Stage 5) — never a
 * plan-name/slug check like `plan.slug === 'premium'`. Toggling a
 * checkbox or changing a limit calls admin_upsert_plan_entitlement()
 * directly for that one (plan, feature) pair; there is no
 * batch-save/diffing step, matching the RPC's own upsert semantics
 * (0045) and this stage's "no unnecessary abstraction" scope.
 */
function PlanEntitlementsSheet({ plan, onOpenChange, onChanged }: PlanEntitlementsSheetProps) {
  const [status, setStatus] = useState<LoadStatus>('loading')
  const [features, setFeatures] = useState<AdminFeature[]>([])
  const [entitlements, setEntitlements] = useState<AdminPlanEntitlement[]>([])
  const [savingFeatureId, setSavingFeatureId] = useState<string | null>(null)
  const [limitDrafts, setLimitDrafts] = useState<Record<string, string>>({})

  const load = useCallback(async () => {
    if (!plan) return
    setStatus('loading')
    try {
      const [featureResult, entitlementResult] = await Promise.all([listAdminFeatures(), listAdminPlanEntitlements(plan.id)])
      setFeatures(featureResult)
      setEntitlements(entitlementResult)
      const drafts: Record<string, string> = {}
      for (const feature of featureResult) {
        const existing = entitlementResult.find((e) => e.featureId === feature.id)
        drafts[feature.id] = existing?.limitValue === null || existing?.limitValue === undefined ? '' : String(existing.limitValue)
      }
      setLimitDrafts(drafts)
      setStatus('ready')
    } catch {
      setStatus('error')
    }
  }, [plan])

  useEffect(() => {
    if (plan) load()
  }, [plan, load])

  const entitlementFor = (featureId: string) => entitlements.find((e) => e.featureId === featureId) ?? null

  const parseLimit = (raw: string): number | null => {
    const trimmed = raw.trim()
    if (trimmed === '') return null
    const parsed = Number(trimmed)
    return Number.isInteger(parsed) && parsed >= 0 ? parsed : null
  }

  const handleToggle = async (feature: AdminFeature, nextEnabled: boolean) => {
    if (!plan) return
    setSavingFeatureId(feature.id)
    try {
      const limitValue = parseLimit(limitDrafts[feature.id] ?? '')
      const result = await upsertAdminPlanEntitlement(plan.id, feature.id, nextEnabled, limitValue)
      setEntitlements((current) => {
        const withoutThis = current.filter((e) => e.featureId !== feature.id)
        return [...withoutThis, result]
      })
      onChanged()
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Something went wrong.')
    } finally {
      setSavingFeatureId(null)
    }
  }

  const handleLimitBlur = async (feature: AdminFeature) => {
    if (!plan) return
    const current = entitlementFor(feature.id)
    if (!current?.enabled) return // only meaningful to save a limit for an enabled entitlement
    setSavingFeatureId(feature.id)
    try {
      const limitValue = parseLimit(limitDrafts[feature.id] ?? '')
      const result = await upsertAdminPlanEntitlement(plan.id, feature.id, true, limitValue)
      setEntitlements((prev) => [...prev.filter((e) => e.featureId !== feature.id), result])
      onChanged()
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Something went wrong.')
    } finally {
      setSavingFeatureId(null)
    }
  }

  return (
    <Sheet open={plan !== null} onOpenChange={onOpenChange}>
      <SheetContent side="right" className="w-full overflow-y-auto sm:max-w-lg">
        <SheetHeader>
          <SheetTitle>{plan ? `${plan.name} entitlements` : 'Entitlements'}</SheetTitle>
          <SheetDescription>Choose which features this plan grants, and any numeric limits.</SheetDescription>
        </SheetHeader>

        <div className="flex flex-col gap-4 px-5 pb-5">
          {status === 'loading' && (
            <div role="status" className="flex flex-col gap-3">
              <span className="sr-only">Loading entitlements…</span>
              {Array.from({ length: 4 }).map((_, index) => (
                <Skeleton key={index} className="h-12 w-full rounded-xl" />
              ))}
            </div>
          )}

          {status === 'error' && (
            <p role="alert" className="text-sm text-destructive">
              We couldn&rsquo;t load entitlements for this plan.
            </p>
          )}

          {status === 'ready' &&
            features.map((feature) => {
              const entitlement = entitlementFor(feature.id)
              const enabled = entitlement?.enabled ?? false
              const isSaving = savingFeatureId === feature.id
              return (
                <div key={feature.id} className="flex items-start justify-between gap-3 rounded-xl border border-border p-3">
                  <div className="flex items-start gap-2.5">
                    <Checkbox
                      id={`feature-${feature.id}`}
                      checked={enabled}
                      disabled={isSaving}
                      onCheckedChange={(checked) => handleToggle(feature, checked === true)}
                    />
                    <div className="flex flex-col">
                      <Label htmlFor={`feature-${feature.id}`} className="font-medium text-foreground">
                        {feature.name}
                      </Label>
                      <span className="text-caption text-muted-foreground">{feature.key}</span>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    {isSaving && <Loader2 className="size-3.5 animate-spin text-muted-foreground" aria-hidden="true" />}
                    <div className="flex flex-col gap-1">
                      <Label htmlFor={`limit-${feature.id}`} className="sr-only">
                        Limit for {feature.name}
                      </Label>
                      <Input
                        id={`limit-${feature.id}`}
                        inputMode="numeric"
                        placeholder="No limit"
                        className="w-24"
                        disabled={!enabled || isSaving}
                        value={limitDrafts[feature.id] ?? ''}
                        onChange={(event) =>
                          setLimitDrafts((current) => ({ ...current, [feature.id]: event.target.value }))
                        }
                        onBlur={() => handleLimitBlur(feature)}
                      />
                    </div>
                  </div>
                </div>
              )
            })}
        </div>
      </SheetContent>
    </Sheet>
  )
}

export default PlanEntitlementsSheet
