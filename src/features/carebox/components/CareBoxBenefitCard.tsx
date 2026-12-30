import { Gift } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { describeBenefit, type BenefitState } from '../model/entitlement'
import { Panel } from './careboxUi'
import { formatCareBoxDate } from './careboxFormat'

const ACTION_LABEL = { claim: 'Claim your CareBox', view_order: 'View order', support: 'Contact support' } as const

/** Subscription entitlement (doc 03 §3.4). Fails closed: only "available" offers Claim. */
function CareBoxBenefitCard({ state, onAction }: { state: BenefitState; onAction?: (action: keyof typeof ACTION_LABEL) => void }) {
  const copy = describeBenefit(state, formatCareBoxDate)
  return (
    <Panel className="flex flex-col gap-4 sm:flex-row sm:items-center" aria-live="polite">
      <div className="flex size-12 shrink-0 items-center justify-center rounded-2xl bg-accent text-accent-foreground">
        <Gift className="size-6" aria-hidden="true" />
      </div>
      <div className="flex-1">
        <h2 className="font-display text-lg text-foreground">{copy.title}</h2>
        <p className="text-body text-muted-foreground">{copy.body}</p>
      </div>
      {copy.action && (
        <Button variant={copy.action === 'claim' ? 'default' : 'outline'} onClick={() => onAction?.(copy.action!)}>
          {ACTION_LABEL[copy.action]}
        </Button>
      )}
    </Panel>
  )
}

export default CareBoxBenefitCard
