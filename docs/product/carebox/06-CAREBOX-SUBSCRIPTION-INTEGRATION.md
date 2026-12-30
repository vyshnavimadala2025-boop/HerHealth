# SIRILA CareBox — Subscription Integration

**Status:** Design only. Payments are **paused** and the subscription and payment schema (`0042–0054`) is **held**. Nothing here activates either.

---

## 1. Prerequisites (must be true before any CareBox entitlement exists)

| # | Prerequisite | Source |
|---|---|---|
| P1 | Owner approves resuming payments. | Management decision (feature flag `payments: 'paused'`). |
| P2 | Subscription schema restored in its **final secure form**: the consolidated "Option B" migration replacing `0042–0046`, closing SUB-1 (self-grant), SUB-3 (`ON DELETE RESTRICT`), SUB-4 (signup depends on `free` slug), SUB-6. | Restoration decision report, 2026-12-22 |
| P3 | Payment layer (`0047–0054` equivalents) restored and re-reviewed, including webhook signature verification and idempotency. | Held migrations + Edge Functions |
| P4 | Plan currency supports **INR**. 0045 constrains `plans.currency = 'USD'`. | Held 0045 |
| P5 | Refund events handled. The held webhook maps `subscription.*` events only; it has **no refund mapping**. CareBox cancellation and refund rules need one. | `razorpay-webhook/provider/webhookEvents.ts` |
| P6 | For the add-on model: a one-time payment flow (Razorpay Orders API + server verification). **Does not exist today.** | — |

Until P1–P5 hold, the CareBox benefit and claim UI stays hidden. Doc 03 §2 covers gating.

---

## 2. How eligibility is defined

- A plan **includes CareBox** when an active `carebox_plan_benefits` row exists for `(plan_id, billing_interval)` (doc 05 §3.12).
- Optionally, a `carebox` key in `feature_catalog` / `plan_entitlements` lets the existing entitlement UI show "Includes CareBox". It is **display only**; issuance reads `carebox_plan_benefits`.
- Eligibility is always evaluated **server-side** at two moments: when an entitlement is **issued** and again when it is **claimed**.

---

## 3. Entitlement issuance

### 3.1 Triggers

| Trigger (held code path) | Issues entitlement? | Period key (`source_ref`) |
|---|---|---|
| `verify_and_activate_own_subscription` succeeds with status `active` (first paid period) | Yes, if the plan benefit applies to this period | Verified `provider_payment_id` |
| Webhook `subscription.charged` → action `charge` (renewal) | Yes, if cadence says this period earns a box | Payment id from the verified event |
| `subscription.authenticated` → `trial` | **No.** Trials never earn a physical box (abuse risk). | — |
| `subscription.activated` without a charge | No | — |
| `pending` / `halted` (past due) | No; unclaimed entitlements are paused (§5) | — |
| Admin `admin_set_user_subscription` | **No** automatic entitlement. Admin may issue `goodwill` with a reason. | `goodwill:<uuid>` |
| Add-on purchase verified (model B) | Yes, `source_type='addon_purchase'` | One-time payment id |

Issuance runs **in the same transaction** as recording the verified event:

```sql
insert into carebox_entitlements (...)
values (...)
on conflict (source_type, source_ref) do nothing;
```

A redelivered webhook or a retried verification therefore never creates a second entitlement. This is the same idempotency approach as `subscription_events.provider_event_id unique` (held 0043).

### 3.2 Cadence: renewal does not always mean a box

`carebox_plan_benefits` defines `boxes_per_period` and `every_n_periods`. Examples (configuration, not decisions):

| Plan / interval | Configuration | Effect |
|---|---|---|
| Monthly | `every_n_periods = 3` | A box on the 1st, 4th, 7th… paid month |
| Monthly, anti-churn variant | First box only after the **2nd** paid charge | Reduces claim-and-cancel |
| Yearly | `boxes_per_period = 4` issued at activation with staggered `available_from` dates | Quarterly boxes for an annual plan |
| Yearly | `boxes_per_period = 1` | One box per year |

The period counter derives from the count of verified charge events for that subscription. It is never stored as a client-editable number.

### 3.3 Claim window

Optional `claim_window_days`. After the deadline an unclaimed entitlement becomes `expired`. Users are told the deadline only if one exists.

---

## 4. Lifecycles

### 4.1 Entitlement states

```mermaid
stateDiagram-v2
  [*] --> Eligible: plan benefit applies to period
  Eligible --> Available: verified payment recorded
  Available --> Claimed: carebox_claim() succeeds
  Available --> Expired: claim window passes
  Available --> Revoked: refund / chargeback / fraud
  Available --> Cancelled: subscription cancelled with refund before claim
  Claimed --> Available: order cancelled before processing (policy)
  Claimed --> [*]
```

`Eligible` is a computed, display-only state ("your plan includes a box when this period's payment is confirmed"). Rows are created at `Available`.

### 4.2 Order states

```mermaid
stateDiagram-v2
  [*] --> OrderCreated
  OrderCreated --> Processing
  OrderCreated --> Cancelled
  Processing --> Packed
  Processing --> Cancelled
  Packed --> Dispatched
  Dispatched --> Delivered
  Dispatched --> Failed
  Failed --> Dispatched: re-attempt
  Failed --> Returned
  Failed --> ReplacementRequired
  Delivered --> ReplacementRequired: damaged / wrong / defective
  Returned --> ReplacementRequired
  Returned --> Refunded
  Cancelled --> Refunded: add-on only, if paid
  ReplacementRequired --> [*]: replacement order created
  Delivered --> [*]
```

`ReplacementRequired` closes the original order and creates a **new order** (`order_kind='replacement'`, `replaces_order_id` set). It is never a second primary order for the entitlement.

### 4.3 Transition authority

| Transition | Actor | Inventory effect |
|---|---|---|
| → OrderCreated | User via `carebox_claim` | Reserve |
| → Processing / Packed | Fulfilment | — (lot assignment at pick) |
| → Dispatched | Fulfilment (tracking ref required) | Issue |
| → Delivered | Fulfilment (courier or customer confirmation recorded) | — |
| → Failed | Fulfilment (reason required) | — |
| → Returned | Fulfilment | Return to stock or write off (inspection) |
| → ReplacementRequired | Support request + fulfilment/admin approval (segregation of duties) | New order reserves |
| → Cancelled | User (only in OrderCreated) or staff | Release |
| → Refunded | System, only when a verified refund event exists | — |

---

## 5. Subscription changes

| Event | Unclaimed entitlement | Claimed, not dispatched | Dispatched or delivered |
|---|---|---|---|
| Cancel at period end (`cancel_at_period_end`) | Stays available until period end or deadline | Proceeds | Proceeds |
| Immediate cancel **with refund** | Revoked | Order cancelled, stock released | Not revoked. Refund handling of box value is a **policy and legal decision** (consumer-protection review). |
| Payment fails (past due / halted) | Paused: not claimable until paid; revoked if the subscription ends unpaid | Proceeds (already paid period) | Proceeds |
| Upgrade mid-period | Unchanged. Option: allow upgrading the **unclaimed** entitlement's package (a policy flag). | No change | No change |
| Downgrade | Effective next period; the current entitlement keeps its package | No change | No change |
| Plan benefit changed by admin | Applies to **future** issuances only (effective dates) | — | — |
| Chargeback / dispute | Revoked if unclaimed; flagged for review if claimed | Hold dispatch pending review | Recorded; no automatic action |
| Account deletion | Entitlement pseudonymised (doc 05 §5). Pending orders cancelled unless legally required to complete. | — | — |

**No duplicate entitlements across upgrades or downgrades:** the period key is the payment id. Changing plans inside a period does not create a new paid charge, so it cannot issue a second entitlement.

---

## 6. Duplicate and fraud prevention

| Threat | Control |
|---|---|
| Replay or duplicate webhook | `unique (source_type, source_ref)`; webhook signature verification (held 0050/0051 pattern) |
| User forges entitlement | No client insert/update; issuance only from internal function |
| Double claim (two tabs, retries) | `select … for update` on the entitlement; partial unique index (one primary order per entitlement); idempotency key |
| Claim-and-cancel | No boxes on trials; configurable minimum paid periods for monthly; revoke on refund before dispatch |
| Repeated replacements | Max one replacement per order without admin approval; reason required; replacement rate monitored per user |
| Multiple accounts to one address | Velocity check (same normalised address and phone across accounts within N days) → manual review flag, not automatic denial |
| Staff misuse | Role separation, approvals for replacements and goodwill, audit log, no staff self-approval |
| Price tampering (add-on) | Client sends no amounts; server computes; payment amount verified against the order total |
| Stale eligibility | Re-check subscription `status ∈ (active)` and the benefit at claim time |

---

## 7. Paused-state behaviour (today)

- No entitlement issuance code is deployed or migrated.
- No CareBox UI that implies purchase or eligibility.
- If the owner wants a public preview, use landing and package pages only, with "CareBox isn't available yet", under a new feature-flag state (doc 03 §2).
