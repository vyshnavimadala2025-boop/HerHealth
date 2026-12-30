# SIRILA CareBox — Product Requirements

> **A Little Care, Delivered to You.**

| | |
|---|---|
| Status | **Proposal, for review.** Nothing in this folder is implemented. |
| Scope of this document | What CareBox is, what exists today, what must be built, and what blocks it. |
| Companion documents | 02 brand and packages · 03 user experience · 04 admin · 05 database · 06 subscription integration · 07 security and privacy · 08 financial model · 09 fulfilment · 10 roadmap |

Throughout this folder:

- **Existing** means verified in the repository on 2026-12-30 (branch `ui/sirila-premium-redesign`).
- **Held** means written but not approved for restoration (migrations `0028–0054`).
- **Proposed** means new design in this folder. It has not been built, migrated or approved.

---

## 1. Summary

SIRILA CareBox is a physical care package (menstrual care, comfort, personal care and small wellness items) that eligible SIRILA subscribers can receive when they purchase or renew an eligible plan, or buy as an add-on.

It extends SIRILA from a digital wellness tracker into a physical, gift-worthy experience. It must feel like SIRILA: calm, private and honest. It must not feel like a discount store.

**CareBox cannot launch on today's platform.** It depends on a subscription and payment layer that is held (Section 3), and on new order, address, inventory and fulfilment infrastructure that does not exist anywhere in the codebase (Section 2).

---

## 2. Existing architecture findings

### 2.1 What exists and is approved (`0001–0027`, `0027a`, `0027b`)

| Area | Finding | Relevance to CareBox |
|---|---|---|
| Identity | `auth.users` + `public.profiles` (`id`, `full_name`, `email` nullable since 0027a, onboarding fields, `age_range`, `tracking_preferences`, `pcos_tracking_enabled`). | No phone number, no address. |
| Wellness data | 19 user-owned wellness tables, all RLS-protected, purged by `_purge_user_wellness_data`. | CareBox must **not** read these (privacy requirement: no inference from cycle data). |
| Admin | `public.admin_roles (user_id, role)` with `check (role in ('admin'))`. `public.is_admin()` is `SECURITY DEFINER`. Admin RPCs follow the 0021/0027 pattern: `is_admin()` first, pinned `search_path`, revoke from `anon`, grant to `authenticated`. IR-03 v2 last-administrator protection (0027b). | Only **one** admin role exists. Role separation for CareBox (e.g. fulfilment staff who must not see sensitive preferences) requires new work. |
| Account deletion | 0027b: `account_deletion_requests` (HMAC only, 30-day retention), wellness purge, Edge Function `delete-account`, Storage object listing, administrators cannot be deleted. | Orders and invoices may need to outlive an account for legal reasons. That conflicts with "delete everything" and needs a retention decision (doc 07). |
| Storage | Only referenced by 0027b for deletion listing. No product-image bucket. | Product photographs need a new bucket and policies. |
| Feature flags | `src/features/featureAvailability/featureAvailability.ts`: `payments: 'paused'`, `aiConversation: 'unavailable'`, `interactionIntelligence: 'disabled'`. | CareBox purchase surfaces must stay behind `payments`, or a new flag, until approved. |

**Not found anywhere** (approved migrations, held migrations, `src/`, `mobile/`): addresses, phone numbers, products, variants, packages, orders, order items, inventory, suppliers, shipping or delivery events, product images, invoices or tax records.

### 2.2 What exists but is held (`0042–0054`)

| Block | Held objects | Notes |
|---|---|---|
| Subscriptions (0042–0046) | `subscriptions` (one row per user, `user_id` PK; `status ∈ free, trial, active, past_due, cancelled, expired`; `current_period_start`, `current_period_end`, `trial_start`, `trial_end`, `cancel_at_period_end`); `plans` (uuid, `slug`, `monthly_price`, `yearly_price`, `currency` **constrained to `'USD'`** by 0045, `trial_days`); `feature_catalog`; `plan_entitlements (plan_id, feature_id, enabled, limit_value)`; `subscription_events` (append-only, `provider_event_id unique`); admin plan RPCs; `cancel_own_subscription`, `downgrade_own_subscription_to_free`, `admin_set_user_subscription`. | Known findings **SUB-1 to SUB-7** (restoration decision report, 2026-12-22). SUB-1 (critical self-grant) is closed only by 0046. SUB-3: `subscription_events … ON DELETE RESTRICT` blocks account deletion. The recommended path when payments resume is **Option B**: one new consolidated migration. |
| Payments (0047–0054) + Edge Functions | Razorpay provider mapping, `verify_and_activate_own_subscription`, webhook lifecycle (`subscription.authenticated/activated/charged/pending/halted/cancelled/completed`), admin subscription visibility, user billing history, trial-expiry correction. Edge Functions `razorpay-checkout`, `razorpay-verify-payment`, `razorpay-webhook`. | Razorpay **Subscriptions** only. The charged amount comes from the Razorpay Plan object. There is **no one-time payment (Orders API) flow**, which an add-on CareBox would need. |

The frontend subscription module (`src/features/subscription/`) is kept but hidden. Plan marketing copy covers only the `free` and `premium` slugs.

### 2.3 Mobile and shared code

- **Mobile app** (`mobile/`, Expo 57 / React Native 0.86): auth, check-ins, cycle tracking, goals, journal and stress recovery. It has no subscription, commerce or address features. `mobile/src/types/entitlements.ts` duplicates the web feature catalogue by hand.
- **Shared packages:** none exist. Any CareBox logic shared between web and mobile would be duplicated or require extracting a package first.

---

## 3. Readiness

| Capability | Status | Why |
|---|---|---|
| Subscription eligibility | **Not ready** | Schema held. SUB-1 to SUB-7 unresolved. Not restored locally. |
| Payment collection | **Not ready, and paused by decision** | Held 0047–0054. One-time payments not designed. Plan currency is USD-only. |
| Address capture | **Absent** | No table, no UI. |
| Orders and fulfilment | **Absent** | No structures. |
| Inventory | **Absent** | No structures. |
| Admin role separation | **Absent** | Single `admin` role. |
| Product images | **Absent** | No bucket. |
| Design system for the experience | **Ready** | SIRILA tokens, typography, motion and logo (redesign branch). |

---

## 4. Goals and non-goals

### Goals

1. Give eligible subscribers a respectful, beautifully presented physical care package.
2. Let users personalise what they receive without disclosing health information.
3. Guarantee **one fulfilment per entitlement**, verified server-side.
4. Give operations staff a complete, auditable tool for catalogue, packages, orders and inventory.
5. Validate the unit economics in a small manual pilot before any automation.

### Non-goals (for this product)

- Selling medicines, supplements, hormonal products or intimate-care treatments.
- Recommending products from cycle, symptom or other wellness data.
- Marketing or advertising based on preferences.
- An open marketplace or third-party sellers.
- Activating payments, subscriptions or held migrations as part of CareBox design.

---

## 5. Users and roles

| Actor | Needs |
|---|---|
| Subscriber | See eligibility and benefits, set preferences, claim, track, view history, get support. |
| Visitor or free user | Understand CareBox and what makes someone eligible. No pricing until it is verified. |
| Gift recipient (later) | Receive a box with a message. Their address is held only for that order. |
| Catalogue manager | Products, variants, images, packages, prices. |
| Fulfilment operator | Pick, pack and dispatch orders. Needs SKUs, the address and the personal note card (Signature only), **not** labelled menstrual preferences. |
| Inventory manager | Stock in and out, adjustments, batches, expiry, suppliers. |
| Support agent | Order status, delivery issues, replacements. Limited personal data. |
| Privacy officer (restricted) | The only role that can view raw sensitive preferences, for a justified, logged reason. |
| Finance viewer | Revenue, cost and margin. Aggregates only. |
| Super-admin | Role assignment. This is today's `admin`. |

Role design: doc 04 §2 and doc 07 §4.

---

## 6. Functional requirements

IDs are referenced across the folder.

**Catalogue and packages**

- **FR-01** Admins manage products, variants, images, descriptions, batch and expiry data, and active or inactive state.
- **FR-02** Admins compose packages (Mini, Comfort, Signature, and a non-menstrual "Wellness" alternative) from products and quantities.
- **FR-03** Prices are shown to users **only** when an admin has verified them (`price_verified_at` set). Otherwise the UI says pricing is not yet available.

**Eligibility and entitlements**

- **FR-04** An entitlement is issued **only by the server**, from a verified subscription event: verified checkout or a verified renewal charge.
- **FR-05** Each entitlement maps to exactly one subscription period key and can produce at most one *primary* order.
- **FR-06** Users see eligibility, the available benefit, claim status and fulfilment status.

**Preferences**

- **FR-07** All menstrual preferences are optional. A non-menstrual package is always selectable.
- **FR-08** Preferences are never inferred from wellness data and never used for advertising.
- **FR-09** Users can view, edit and delete their preferences at any time.

**Orders**

- **FR-10** Claiming creates an order whose items and prices are **snapshots** at claim time.
- **FR-11** Users can view order reference, date, status, dispatch and tracking reference (only if one was entered), delivery address and support contact.
- **FR-12** Users can view their order history.
- **FR-13** Users cannot change fulfilment status, price, items or entitlement.

**Operations**

- **FR-14** Fulfilment staff update status through server-authorised actions. Every transition is logged.
- **FR-15** Inventory changes are transaction-safe, with an append-only movement ledger, low-stock and expiry alerts.
- **FR-16** Failed deliveries, returns and replacements follow defined workflows (doc 06 §5).
- **FR-17** Analytics: orders, orders by package, fulfilment rate, delivery failures, product demand, inventory consumption and gross margin.

**Honesty**

- **FR-18** No fabricated tracking, delivery dates, stock levels, prices or supplier names anywhere in the UI.
- **FR-19** No product is described as treating a symptom.

---

## 7. Non-functional requirements

| Area | Requirement |
|---|---|
| Security | RLS on every table. Admin actions only through `SECURITY DEFINER` RPCs with role checks (0021 pattern). No service-role key in the client. |
| Privacy | Data minimisation. Sensitive preferences are restricted. Retention is defined per table. Indian DPDP Act 2023 obligations need legal review (doc 07). |
| Integrity | Idempotent entitlement issuance. Unique constraints prevent duplicate claims. Inventory cannot go negative. |
| Auditability | Append-only event tables for orders, inventory and admin access to sensitive data. |
| Accessibility | WCAG 2.2 AA. Reduced-motion support. Real text instead of images of text. |
| Performance | CareBox pages are lazy-loaded routes (as in redesign M3). Product images in AVIF/WebP with explicit dimensions. |
| Honesty | Matches the existing "honest intelligence" rules: show unknowns as unknown. |

---

## 8. Success measures (definitions only)

No targets are set here. Targets need pilot data.

- Claim rate = claimed entitlements ÷ issued entitlements, per period.
- On-time dispatch rate = orders dispatched within the operations SLA ÷ orders created. The SLA is to be defined in the pilot.
- Delivery failure rate = failed ÷ dispatched.
- Replacement rate = replacement orders ÷ delivered orders.
- Contribution margin per box, from doc 08, using actual costs.
- Preference opt-in rate (informational; no target, because preferences are optional by design).
- Support contacts per 100 orders.

---

## 9. Dependencies and blockers

| # | Blocker | Owner decision needed |
|---|---|---|
| B1 | Payments are paused and the subscription and payment schema is held. | Resume payments; approve the consolidated subscription migration (Option B). |
| B2 | Plan currency is constrained to USD; delivery is in India. | INR pricing decision and migration change. |
| B3 | No one-time payment flow exists (needed for the add-on model). | Approve a Razorpay one-time payment design. |
| B4 | Single admin role. | Approve the role model in doc 04. |
| B5 | Order retention conflicts with account deletion (like SUB-3). | Legal and accounting retention decision (doc 07 §7). |
| B6 | Regulatory review: food (FSSAI), Legal Metrology labelling, consumer-protection e-commerce rules, sanitary-product standards, GST invoicing, DPDP. | Engage professionals (doc 09 §8). |
| B7 | No suppliers, costs or prices exist yet. | Procurement; financial model inputs (doc 08). |
| B8 | Mobile has no commerce surface and no shared package. | Decide whether mobile shows CareBox read-only at first. |

---

## 10. Product decisions

### 10.1 Decided (owner approval, 2026-12-30)

These are the working defaults. They can change after the pilot, but further work assumes them.

| # | Decision | Detail |
|---|---|---|
| D1 | Launch commercial model | **Model B for the pilot**: a paid add-on available to active subscribers. **Hybrid later**, after pilot data is measured (doc 08 §6). Pure Model A is not planned for launch. |
| D2 | Gifting | **Not in the pilot.** Boxes go only to the member's own address. The Signature personal note is a card in the member's own box; the prototype calls it a "personal note card" everywhere. |
| D3 | Wellness box | **Always offered**, alongside every package level, for members who do not want menstrual products. |

Because of D1, a one-time payment flow (blocker B3, doc 10 §3) is now on the pilot's critical path.

### 10.2 Still open

1. Cadence: one box per billing period, or per N periods for yearly plans (doc 06 §3). Under Model B this becomes a purchase limit per period, not an entitlement.
2. Which plans are eligible. Today only `free` and `premium` exist in held seed data.
3. Pilot geography and delivery partner.
4. Support channel (email or in-app feedback reuse) and response-time commitment.
