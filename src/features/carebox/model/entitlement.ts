/**
 * CareBox benefit presentation (docs/product/carebox/03 §3.4, 06 §4.1).
 * The server is the only authority on eligibility; this maps the state it
 * returns to calm, honest copy and the single next action.
 * Fail closed: any state we can't verify never offers an action to buy or claim.
 *
 * Two phases (doc 01 §10.1, D1):
 * - Pilot: CareBox is an optional paid add-on for active subscribers
 *   (`addon_*` states). Nothing is included in the plan price.
 * - Later hybrid phase: some plans may include a box per period
 *   (`eligible_pending`, `available`, `claimed`, `expired`, `cancelled`,
 *   `revoked`). Kept for that phase; not offered in the pilot.
 */
import type { OrderStatus } from './orderStatus'

export type BenefitState =
  // Pilot (paid add-on)
  | { kind: 'addon_not_on_sale' }
  | { kind: 'addon_available' }
  | { kind: 'addon_limit_reached'; nextAvailableFrom?: string }
  | { kind: 'addon_area_unavailable' }
  // Later hybrid phase (included box)
  | { kind: 'not_eligible' }
  | { kind: 'eligible_pending' }
  | { kind: 'available'; packageName: string; periodStart: string; claimDeadline?: string }
  | { kind: 'claimed'; claimedAt: string; orderRef: string; orderStatus: OrderStatus }
  | { kind: 'expired'; claimDeadline?: string }
  | { kind: 'cancelled' }
  | { kind: 'revoked' }
  // Either phase
  | { kind: 'error' }

export type BenefitAction = 'buy' | 'claim' | 'view_order' | 'support' | null

export interface BenefitCopy {
  title: string
  body: string
  action: BenefitAction
}

export const PILOT_STATES = ['addon_not_on_sale', 'addon_available', 'addon_limit_reached', 'addon_area_unavailable'] as const

export function isPilotState(state: BenefitState): boolean {
  return (PILOT_STATES as readonly string[]).includes(state.kind)
}

export function describeBenefit(state: BenefitState, formatDate: (iso: string) => string): BenefitCopy {
  switch (state.kind) {
    case 'addon_not_on_sale':
      return {
        title: "CareBox isn't on sale yet",
        body: 'No price has been set and nothing can be charged. We’ll let you know when it’s available.',
        action: null,
      }
    case 'addon_available':
      return {
        title: 'Add a CareBox',
        body: 'An optional box for members with an active SIRILA plan. You’ll see the confirmed price before you pay.',
        action: 'buy',
      }
    case 'addon_limit_reached':
      return {
        title: 'You’ve ordered your CareBox for now',
        body: state.nextAvailableFrom
          ? `You can order another from ${formatDate(state.nextAvailableFrom)}.`
          : 'You can order another one later.',
        action: null,
      }
    case 'addon_area_unavailable':
      return {
        title: 'CareBox doesn’t deliver to your area yet',
        body: 'We’ll let you know if that changes.',
        action: null,
      }
    case 'not_eligible':
      return {
        title: 'CareBox isn’t available on your current plan',
        body: 'CareBox is offered to members with an active SIRILA plan.',
        action: null,
      }
    case 'eligible_pending':
      return {
        title: 'Your CareBox will be available soon',
        body: "It becomes available once this period's payment is confirmed.",
        action: null,
      }
    case 'available':
      return {
        title: `Your ${state.packageName} is available`,
        body: state.claimDeadline
          ? `For your plan period starting ${formatDate(state.periodStart)}. Claim by ${formatDate(state.claimDeadline)}.`
          : `For your plan period starting ${formatDate(state.periodStart)}.`,
        action: 'claim',
      }
    case 'claimed':
      return {
        title: 'CareBox claimed',
        body: `Claimed on ${formatDate(state.claimedAt)}. Order ${state.orderRef}.`,
        action: 'view_order',
      }
    case 'expired':
      return {
        title: 'This CareBox benefit has ended',
        body: state.claimDeadline
          ? `It wasn't claimed before ${formatDate(state.claimDeadline)}.`
          : "It wasn't claimed during its plan period.",
        action: 'support',
      }
    case 'cancelled':
      return {
        title: 'This CareBox benefit was cancelled',
        body: 'It was cancelled together with the plan period it belonged to.',
        action: 'support',
      }
    case 'revoked':
      return {
        title: "This CareBox benefit isn't available",
        body: 'If you think this is a mistake, our support team can help.',
        action: 'support',
      }
    case 'error':
      return {
        title: "We couldn't check your CareBox benefit",
        body: 'Please try again in a moment.',
        action: null,
      }
  }
}
