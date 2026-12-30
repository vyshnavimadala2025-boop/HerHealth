/**
 * CareBox order lifecycle (docs/product/carebox/06 §4.2). Pure and
 * dependency-free so the same rules can back the future server RPC tests,
 * the admin action buttons and the member timeline.
 *
 * The client never decides a transition: carebox_transition_order() on the
 * server validates the same table. This module only decides what the UI
 * offers and how recorded events are shown.
 */

export const ORDER_STATUSES = [
  'order_created',
  'processing',
  'packed',
  'dispatched',
  'delivered',
  'failed',
  'returned',
  'replacement_required',
  'cancelled',
  'refunded',
] as const

export type OrderStatus = (typeof ORDER_STATUSES)[number]

export const ORDER_TRANSITIONS: Readonly<Record<OrderStatus, readonly OrderStatus[]>> = {
  order_created: ['processing', 'cancelled'],
  processing: ['packed', 'cancelled'],
  packed: ['dispatched'],
  dispatched: ['delivered', 'failed'],
  failed: ['dispatched', 'returned', 'replacement_required'],
  delivered: ['replacement_required'],
  returned: ['replacement_required', 'refunded'],
  // Refund after cancellation applies only to paid add-ons; the server enforces that.
  cancelled: ['refunded'],
  replacement_required: [],
  refunded: [],
}

export function canTransition(from: OrderStatus, to: OrderStatus): boolean {
  return ORDER_TRANSITIONS[from].includes(to)
}

export const TERMINAL_STATUSES: readonly OrderStatus[] = ORDER_STATUSES.filter((s) => ORDER_TRANSITIONS[s].length === 0)

/** Member-facing labels. `packed` is internal and reads as "Processing". */
export const ORDER_STATUS_LABEL: Readonly<Record<OrderStatus, string>> = {
  order_created: 'Order created',
  processing: 'Processing',
  packed: 'Processing',
  dispatched: 'Dispatched',
  delivered: 'Delivered',
  failed: 'Delivery unsuccessful',
  returned: 'Returned',
  replacement_required: 'Replacement on the way',
  cancelled: 'Cancelled',
  refunded: 'Refunded',
}

/** Admin-facing action labels for a transition into `to`. */
export const TRANSITION_ACTION_LABEL: Readonly<Record<OrderStatus, string>> = {
  order_created: 'Create order',
  processing: 'Start processing',
  packed: 'Mark packed',
  dispatched: 'Dispatch',
  delivered: 'Mark delivered',
  failed: 'Mark delivery failed',
  returned: 'Mark returned',
  replacement_required: 'Request replacement',
  cancelled: 'Cancel order',
  refunded: 'Mark refunded',
}

const EXCEPTIONS: ReadonlySet<OrderStatus> = new Set(['failed', 'returned', 'replacement_required', 'cancelled', 'refunded'])

export function isExceptionStatus(status: OrderStatus): boolean {
  return EXCEPTIONS.has(status)
}

export interface OrderEvent {
  toStatus: OrderStatus
  /** ISO timestamp, as recorded server-side. Never invented on the client. */
  occurredAt: string
}

export type TimelineStepState = 'done' | 'current' | 'upcoming'

export interface TimelineStep {
  key: 'order_created' | 'processing' | 'dispatched' | 'delivered'
  label: string
  state: TimelineStepState
  /** Only present when an event actually recorded this step. */
  occurredAt?: string
}

const MAIN_PATH: TimelineStep['key'][] = ['order_created', 'processing', 'dispatched', 'delivered']

/** Which main-path step a status belongs to (packed counts as processing). */
function mainStepOf(status: OrderStatus): TimelineStep['key'] | null {
  if (status === 'packed') return 'processing'
  return (MAIN_PATH as string[]).includes(status) ? (status as TimelineStep['key']) : null
}

/**
 * Builds the member timeline from RECORDED events only: a step is "done"
 * only if an event reached it, so no date or progress is ever fabricated.
 * Returns the latest exception (if the order left the main path) separately
 * so the UI can show it as a calm notice rather than a timeline step.
 */
export function buildTimeline(events: readonly OrderEvent[]): { steps: TimelineStep[]; exception: OrderEvent | null } {
  const ordered = [...events].sort((a, b) => a.occurredAt.localeCompare(b.occurredAt))
  const reached = new Map<TimelineStep['key'], string>()
  for (const event of ordered) {
    const step = mainStepOf(event.toStatus)
    if (step && !reached.has(step)) reached.set(step, event.occurredAt)
  }
  const latest = ordered.at(-1) ?? null
  const exception = latest && isExceptionStatus(latest.toStatus) ? latest : null

  let furthest = -1
  MAIN_PATH.forEach((key, i) => {
    if (reached.has(key)) furthest = i
  })

  const steps = MAIN_PATH.map((key, i): TimelineStep => {
    const occurredAt = reached.get(key)
    const state: TimelineStepState =
      i < furthest || (i === furthest && key === 'delivered') ? 'done' : i === furthest ? 'current' : 'upcoming'
    return { key, label: ORDER_STATUS_LABEL[key], state, ...(occurredAt ? { occurredAt } : {}) }
  })
  return { steps, exception }
}
