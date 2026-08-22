import { useRef, useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { CreditCard, Loader2, Plus } from 'lucide-react'
import { toast } from 'sonner'
import PageHeader from '@/components/shared/PageHeader'
import EmptyState from '@/components/shared/EmptyState'
import Skeleton from '@/components/shared/Skeleton'
import { Badge } from '@/components/ui/badge'
import { Button, buttonVariants } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetDescription } from '@/components/ui/sheet'
import {
  AlertDialog,
  AlertDialogTrigger,
  AlertDialogContent,
  AlertDialogHeader,
  AlertDialogFooter,
  AlertDialogTitle,
  AlertDialogDescription,
  AlertDialogAction,
  AlertDialogCancel,
} from '@/components/ui/alert-dialog'
import { useAdminPlans } from '@/features/admin/plans/useAdminPlans'
import { planFormSchema, planFormValuesToInput, planToFormValues, EMPTY_PLAN_FORM_VALUES, type PlanFormValues } from '@/features/admin/plans/planSchema'
import type { AdminPlan } from '@/features/admin/plans/types'
import PlanEntitlementsSheet from '@/features/admin/plans/PlanEntitlementsSheet'

function formatPrice(amount: number | null, currency: string): string {
  if (amount === null) return '—'
  return new Intl.NumberFormat('en-US', { style: 'currency', currency, minimumFractionDigits: amount % 1 === 0 ? 0 : 2 }).format(amount)
}

function formatAdminDate(iso: string): string {
  return new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })
}

function PlanStatusBadge({ isActive }: { isActive: boolean }) {
  return isActive ? (
    <Badge className="bg-support text-support-foreground">Active</Badge>
  ) : (
    <Badge variant="outline" className="text-muted-foreground">
      Inactive
    </Badge>
  )
}

function PriceCell({ plan }: { plan: AdminPlan }) {
  return (
    <div className="flex flex-col">
      <span>{formatPrice(plan.monthlyPrice, plan.currency)}/mo</span>
      <span className="text-caption text-muted-foreground">{formatPrice(plan.yearlyPrice, plan.currency)}/yr</span>
    </div>
  )
}

interface PlanFormSheetProps {
  /** null = create mode. A real plan = edit mode, prefilled from it. */
  plan: AdminPlan | null
  open: boolean
  onOpenChange: (open: boolean) => void
  onCreate: (input: ReturnType<typeof planFormValuesToInput>) => Promise<unknown>
  onUpdate: (planId: string, input: ReturnType<typeof planFormValuesToInput>) => Promise<unknown>
}

/**
 * Stage 5, Step 5: create/edit form, using this codebase's existing Sheet +
 * react-hook-form + zod pattern (ChangePasswordForm.tsx, AdminFeedbackPage
 * .tsx's FeedbackDetailSheet — no new form/dialog pattern introduced).
 * Client validation (planFormSchema) is for UX only; admin_create_plan()/
 * admin_update_plan()'s own table constraints (0045) remain authoritative
 * — a server rejection still surfaces as the submitError message below,
 * exactly like a client validation failure would, so the user always sees
 * *a* reason, but the server is never bypassed by only trusting the client.
 */
function PlanFormSheet({ plan, open, onOpenChange, onCreate, onUpdate }: PlanFormSheetProps) {
  const [submitError, setSubmitError] = useState<string | null>(null)
  const isSubmittingRef = useRef(false)
  const isEdit = plan !== null

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<PlanFormValues>({
    resolver: zodResolver(planFormSchema),
    values: plan ? planToFormValues(plan) : EMPTY_PLAN_FORM_VALUES,
  })

  const onSubmit = async (values: PlanFormValues) => {
    if (isSubmittingRef.current) return
    isSubmittingRef.current = true
    setSubmitError(null)
    try {
      const input = planFormValuesToInput(values)
      if (isEdit) {
        await onUpdate(plan.id, input)
        toast.success('Plan updated.')
      } else {
        await onCreate(input)
        toast.success('Plan created.')
        reset(EMPTY_PLAN_FORM_VALUES)
      }
      onOpenChange(false)
    } catch (error) {
      setSubmitError(error instanceof Error ? error.message : 'Something went wrong.')
    } finally {
      isSubmittingRef.current = false
    }
  }

  return (
    <Sheet
      open={open}
      onOpenChange={(next) => {
        if (!next) setSubmitError(null)
        onOpenChange(next)
      }}
    >
      <SheetContent side="right" className="w-full overflow-y-auto sm:max-w-lg">
        <SheetHeader>
          <SheetTitle>{isEdit ? 'Edit plan' : 'Create plan'}</SheetTitle>
          <SheetDescription>
            {isEdit ? 'Update this plan’s definition.' : 'Add a new plan to the catalog.'}
          </SheetDescription>
        </SheetHeader>

        <form onSubmit={handleSubmit(onSubmit)} noValidate className="flex flex-col gap-4 px-5 pb-5">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="plan-name">Name</Label>
            <Input id="plan-name" aria-invalid={!!errors.name} {...register('name')} />
            {errors.name && (
              <p role="alert" className="text-caption text-destructive">
                {errors.name.message}
              </p>
            )}
          </div>

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="plan-slug">Slug</Label>
            <Input id="plan-slug" aria-invalid={!!errors.slug} {...register('slug')} />
            {errors.slug && (
              <p role="alert" className="text-caption text-destructive">
                {errors.slug.message}
              </p>
            )}
          </div>

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="plan-description">Description</Label>
            <Textarea id="plan-description" rows={3} aria-invalid={!!errors.description} {...register('description')} />
            {errors.description && (
              <p role="alert" className="text-caption text-destructive">
                {errors.description.message}
              </p>
            )}
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="plan-monthly-price">Monthly price</Label>
              <Input id="plan-monthly-price" inputMode="decimal" aria-invalid={!!errors.monthlyPrice} {...register('monthlyPrice')} />
              {errors.monthlyPrice && (
                <p role="alert" className="text-caption text-destructive">
                  {errors.monthlyPrice.message}
                </p>
              )}
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="plan-yearly-price">Yearly price</Label>
              <Input id="plan-yearly-price" inputMode="decimal" aria-invalid={!!errors.yearlyPrice} {...register('yearlyPrice')} />
              {errors.yearlyPrice && (
                <p role="alert" className="text-caption text-destructive">
                  {errors.yearlyPrice.message}
                </p>
              )}
            </div>
          </div>

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="plan-currency">Currency</Label>
            {/* Fixed to USD — plans_currency_check (0045) allows only this
                value today; a real select isn't built for a single option. */}
            <Input id="plan-currency" value="USD" disabled {...register('currency')} />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="plan-trial-days">Trial days</Label>
              <Input id="plan-trial-days" inputMode="numeric" aria-invalid={!!errors.trialDays} {...register('trialDays')} />
              {errors.trialDays && (
                <p role="alert" className="text-caption text-destructive">
                  {errors.trialDays.message}
                </p>
              )}
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="plan-display-order">Display order</Label>
              <Input id="plan-display-order" inputMode="numeric" aria-invalid={!!errors.displayOrder} {...register('displayOrder')} />
              {errors.displayOrder && (
                <p role="alert" className="text-caption text-destructive">
                  {errors.displayOrder.message}
                </p>
              )}
            </div>
          </div>

          {submitError && (
            <p role="alert" className="text-caption text-destructive">
              {submitError}
            </p>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={isSubmitting}>
              Cancel
            </Button>
            <Button type="submit" disabled={isSubmitting}>
              {isSubmitting && <Loader2 className="animate-spin" aria-hidden="true" />}
              {isSubmitting ? 'Saving…' : isEdit ? 'Save changes' : 'Create plan'}
            </Button>
          </div>
        </form>
      </SheetContent>
    </Sheet>
  )
}

interface DeactivatePlanDialogProps {
  plan: AdminPlan
  onConfirm: () => Promise<void>
}

/**
 * Stage 5, Step 6: deactivation is confirmed (impactful, easy to trigger
 * by accident in a table row) — activation is not (reversible, low-risk,
 * a plain button is enough). Same AlertDialog pattern as DeleteGoalDialog
 * and every other confirm-before-action flow in this codebase.
 *
 * Deliberately does NOT claim this is reversible-without-consequence for
 * existing subscribers — see 0045's admin_set_plan_active comment for the
 * known, unresolved entitlement-resolution interaction this can cause.
 */
function DeactivatePlanDialog({ plan, onConfirm }: DeactivatePlanDialogProps) {
  const [open, setOpen] = useState(false)
  const [isSaving, setIsSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const handleConfirm = async () => {
    setIsSaving(true)
    setError(null)
    try {
      await onConfirm()
      toast.success(`${plan.name} deactivated.`)
      setOpen(false)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong.')
    } finally {
      setIsSaving(false)
    }
  }

  return (
    <AlertDialog open={open} onOpenChange={(next) => !isSaving && setOpen(next)}>
      <AlertDialogTrigger asChild>
        <Button type="button" variant="outline" size="sm">
          Deactivate
        </Button>
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Deactivate {plan.name}?</AlertDialogTitle>
          <AlertDialogDescription>
            This removes {plan.name} from the plan catalog for new signups. It does not cancel or change any
            existing subscriber&rsquo;s subscription record.
          </AlertDialogDescription>
        </AlertDialogHeader>
        {error && (
          <p role="alert" className="text-caption text-destructive">
            {error}
          </p>
        )}
        <AlertDialogFooter>
          <AlertDialogCancel disabled={isSaving}>Cancel</AlertDialogCancel>
          <AlertDialogAction
            onClick={(event) => {
              event.preventDefault()
              handleConfirm()
            }}
            disabled={isSaving}
            className={buttonVariants({ variant: 'destructive' })}
          >
            {isSaving && <Loader2 className="animate-spin" aria-hidden="true" />}
            {isSaving ? 'Deactivating…' : 'Deactivate plan'}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}

/**
 * Stage 5: admin plan management. Reads via public.admin_list_plans()
 * (0045) — includes inactive plans, unlike the public pricing page's own
 * query. Mutations (create/update/activate/deactivate) go through their
 * own narrow, is_admin()-gated RPCs (0045) — this page never writes to
 * plans/plan_entitlements directly.
 */
function AdminPlansPage() {
  const { status, plans, create, update, setActive, refresh } = useAdminPlans()
  const [formPlan, setFormPlan] = useState<AdminPlan | null>(null)
  const [formOpen, setFormOpen] = useState(false)
  const [entitlementsPlan, setEntitlementsPlan] = useState<AdminPlan | null>(null)
  const [activatingId, setActivatingId] = useState<string | null>(null)

  const openCreate = () => {
    setFormPlan(null)
    setFormOpen(true)
  }

  const openEdit = (plan: AdminPlan) => {
    setFormPlan(plan)
    setFormOpen(true)
  }

  const handleActivate = async (plan: AdminPlan) => {
    setActivatingId(plan.id)
    try {
      await setActive(plan.id, true)
      toast.success(`${plan.name} activated.`)
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Something went wrong.')
    } finally {
      setActivatingId(null)
    }
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <PageHeader title="Plans" description="Manage the SIRILA subscription plan catalog." />
        <Button type="button" onClick={openCreate} className="self-start sm:self-auto">
          <Plus aria-hidden="true" />
          Create plan
        </Button>
      </div>

      {status === 'error' && (
        <div className="flex flex-col items-start gap-3 rounded-2xl border border-destructive/30 bg-card p-4 shadow-sm sm:flex-row sm:items-center sm:justify-between">
          <p role="alert" className="text-sm text-foreground">
            We couldn&rsquo;t load plans.
          </p>
          <Button type="button" variant="outline" size="sm" onClick={refresh}>
            Try again
          </Button>
        </div>
      )}

      {status === 'loading' && (
        <div role="status" className="flex flex-col gap-2">
          <span className="sr-only">Loading plans…</span>
          {Array.from({ length: 3 }).map((_, index) => (
            <Skeleton key={index} className="h-14 w-full rounded-xl" />
          ))}
        </div>
      )}

      {status === 'ready' && plans.length === 0 && (
        <EmptyState icon={CreditCard} title="No plans yet" description="No subscription plans have been created." />
      )}

      {status === 'ready' && plans.length > 0 && (
        <div className="overflow-x-auto rounded-2xl border border-border bg-card shadow-sm">
          <table className="w-full min-w-[900px] text-left text-sm">
            <thead>
              <tr className="border-b border-border text-caption font-medium tracking-wide text-muted-foreground uppercase">
                <th scope="col" className="px-4 py-3">
                  Plan
                </th>
                <th scope="col" className="px-4 py-3">
                  Price
                </th>
                <th scope="col" className="px-4 py-3">
                  Trial
                </th>
                <th scope="col" className="px-4 py-3">
                  Entitlements
                </th>
                <th scope="col" className="px-4 py-3">
                  Status
                </th>
                <th scope="col" className="px-4 py-3">
                  Updated
                </th>
                <th scope="col" className="px-4 py-3">
                  <span className="sr-only">Actions</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {plans.map((plan) => (
                <tr key={plan.id} className="border-b border-border last:border-b-0 hover:bg-muted/50">
                  <td className="px-4 py-3">
                    <p className="font-medium text-foreground">{plan.name}</p>
                    <p className="text-caption text-muted-foreground">{plan.slug}</p>
                  </td>
                  <td className="px-4 py-3 text-muted-foreground">
                    <PriceCell plan={plan} />
                  </td>
                  <td className="px-4 py-3 whitespace-nowrap text-muted-foreground">
                    {plan.trialDays === null ? '—' : `${plan.trialDays} days`}
                  </td>
                  <td className="px-4 py-3 text-muted-foreground">
                    <Button type="button" variant="ghost" size="sm" onClick={() => setEntitlementsPlan(plan)}>
                      {plan.entitlementCount} <span className="sr-only">— manage entitlements for {plan.name}</span>
                    </Button>
                  </td>
                  <td className="px-4 py-3">
                    <PlanStatusBadge isActive={plan.isActive} />
                  </td>
                  <td className="px-4 py-3 whitespace-nowrap text-muted-foreground">{formatAdminDate(plan.updatedAt)}</td>
                  <td className="px-4 py-3">
                    <div className="flex justify-end gap-2">
                      <Button type="button" variant="outline" size="sm" onClick={() => openEdit(plan)}>
                        Edit
                      </Button>
                      {plan.isActive ? (
                        <DeactivatePlanDialog plan={plan} onConfirm={() => setActive(plan.id, false).then(() => {})} />
                      ) : (
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => handleActivate(plan)}
                          disabled={activatingId === plan.id}
                        >
                          {activatingId === plan.id && <Loader2 className="animate-spin" aria-hidden="true" />}
                          Activate
                        </Button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <PlanFormSheet plan={formPlan} open={formOpen} onOpenChange={setFormOpen} onCreate={create} onUpdate={update} />

      <PlanEntitlementsSheet
        plan={entitlementsPlan}
        onOpenChange={(open) => {
          if (!open) setEntitlementsPlan(null)
        }}
        onChanged={refresh}
      />
    </div>
  )
}

export default AdminPlansPage
