import { Gift, ShoppingBag } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { describeBenefit, isPilotState, type BenefitAction, type BenefitState } from '../model/entitlement'
import { Panel } from './careboxUi'
import { formatCareBoxDate } from './careboxFormat'
import { SUPPORT_PENDING_NOTE } from './careboxCopy'

const ACTION_LABEL: Record<Exclude<BenefitAction, null>, string> = {
  buy: 'See CareBox options',
  claim: 'Claim your CareBox',
  view_order: 'View order',
  support: 'Contact support',
}

/**
 * CareBox benefit status (doc 03 §3.4). Fails closed: only `addon_available`
 * (pilot) and `available` (later hybrid phase) offer a buy or claim action.
 * Without a support handler the support action shows an explicit notice
 * instead of a button that does nothing (the support channel is undecided).
 */
function CareBoxBenefitCard({ state, onAction }: { state: BenefitState; onAction?: (action: Exclude<BenefitAction, null>) => void }) {
  const copy = describeBenefit(state, formatCareBoxDate)
  const Icon = isPilotState(state) ? ShoppingBag : Gift
  const action = copy.action
  const supportUnavailable = action === 'support' && !onAction
  return (
    <Panel className="flex flex-col gap-4 sm:flex-row sm:items-center">
      <div className="flex size-12 shrink-0 items-center justify-center rounded-2xl bg-accent text-accent-foreground">
        <Icon className="size-6" aria-hidden="true" />
      </div>
      <div className="flex-1">
        <h2 className="font-display text-lg text-foreground">{copy.title}</h2>
        <p className="text-body text-muted-foreground">{copy.body}</p>
        {supportUnavailable && <p className="mt-1 text-caption text-muted-foreground">{SUPPORT_PENDING_NOTE}</p>}
      </div>
      {action && !supportUnavailable && (
        <Button variant={action === 'buy' || action === 'claim' ? 'default' : 'outline'} onClick={() => onAction?.(action)}>
          {ACTION_LABEL[action]}
        </Button>
      )}
    </Panel>
  )
}

export default CareBoxBenefitCard
