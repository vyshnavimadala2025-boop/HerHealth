/**
 * CareBox benefit (entitlement) presentation (docs/product/carebox/03 §3.4,
 * 06 §4.1). The server is the only authority on eligibility; this maps the
 * state it returns to calm, honest copy and the single next action.
 * Fail closed: any state we can't verify never offers "Claim".
 */
import type { OrderStatus } from './orderStatus'

export type BenefitState =
  | { kind: 'not_eligible' }
  | { kind: 'eligible_pending' }
  | { kind: 'available'; packageName: string; periodStart: string; claimDeadline?: string }
  | { kind: 'claimed'; claimedAt: string; orderRef: string; orderStatus: OrderStatus }
  | { kind: 'expired'; claimDeadline?: string }
  | { kind: 'cancelled' }
  | { kind: 'revoked' }
  | { kind: 'error' }

export type BenefitAction = 'claim' | 'view_order' | 'support' | null

export interface BenefitCopy {
  title: string
  body: string
  action: BenefitAction
}

export function describeBenefit(state: BenefitState, formatDate: (iso: string) => string): BenefitCopy {
  switch (state.kind) {
    case 'not_eligible':
      return {
        title: "Your current plan doesn't include CareBox",
        body: 'CareBox is available with eligible SIRILA plans.',
        action: null,
      }
    case 'eligible_pending':
      return {
        title: 'CareBox is part of your plan',
        body: "Your box becomes available once this period's payment is confirmed.",
        action: null,
      }
    case 'available':
      return {
        title: `Your ${state.packageName} is ready to claim`,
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
