# SIRILA CareBox — Implementation Roadmap

**Status:** Proposal. No stage has started. Every stage has an **approval gate**. No dates are given, because duration depends on decisions and on the payments restoration timeline.

---

## 1. Dependency overview

```mermaid
flowchart TD
  D0["Owner decisions<br/>model, plans, cadence, geography"] --> S1
  S1["Stage 1<br/>Product specification"] --> S2["Stage 2<br/>UI prototype"]
  S1 --> S3["Stage 3<br/>Backend architecture"]
  R1["Payments resumed +<br/>subscription Option B migration<br/>(SUB-1..7 closed, INR, refunds)"] --> S4
  S3 --> S4["Stage 4<br/>Subscription integration"]
  S2 --> S5
  S4 --> S5["Stage 5<br/>Pilot"]
  L["Regulatory + tax + privacy review"] --> S5
  S5 --> S6["Stage 6<br/>Scale"]
```

The critical path runs through **R1** (payments and subscription restoration), which is outside CareBox's scope and currently paused.

---

## 2. Stages

### Stage 1: Product specification

| | |
|---|---|
| Deliverables | Approved brand and packages (doc 02); filled catalogue with verified products; preference set (doc 03 §3.3); filled financial calculator (doc 08 §7) |
| Entry | This documentation reviewed |
| Exit (gate) | Owner approves packages, launch model and preference questions; supplier quotes in hand |
| Code changes | None |

### Stage 2: UI prototype

| | |
|---|---|
| Deliverables | Clickable prototype of the user screens (doc 03) and admin screens (doc 04) using the SIRILA design system, with sample data labelled "Illustrative example — not real data" (the `/design-system` convention) |
| Implementation | **Built (2026-12-30), on branch `ui/sirila-premium-redesign`, local only.** Flag `carebox: 'disabled'` in `featureAvailability.ts`; there is no `/carebox` route. Preview at `/design-system/carebox?screen=…`, registered only in development builds (`import.meta.env.DEV`) and linked from `/design-system`. Code is in `src/features/carebox/` (pure model + tests, member components, admin components, illustrative data) and `src/pages/CareBoxPrototypePage.tsx`. Every package is unpriced (`price.verified: false`); staff role masking is shown with a "Viewing as" switch; status actions are disabled. |
| Exit (gate) | Usability review (including accessibility and privacy copy) |
| Must not | Call any backend; show real prices |

### Stage 3: Backend architecture

| | |
|---|---|
| Deliverables | Final schema (doc 05) as **new** migrations after the subscription restoration; RPCs; RLS; pgTAP/SQL tests; storage bucket; account-deletion integration |
| Entry | Doc 05 approved; subscription Option B migration design approved |
| Exit (gate) | Security review; all RLS/RPC tests passing on the local stack; account deletion verified with CareBox data |
| Must not | Modify approved migrations `0001–0027b`; apply held migrations without their own approval |

### Stage 4: Subscription integration

| | |
|---|---|
| Deliverables | Entitlement issuance in the verified checkout and webhook paths; cadence; claim flow; refund handling; (Model B) one-time payment flow with server verification |
| Entry | **R1 complete**; Stage 3 passed |
| Exit (gate) | Idempotency tests (duplicate webhooks, double claim); refund and cancellation scenarios; penetration test |

### Stage 5: Pilot

| | |
|---|---|
| Scope | Limited catalogue (one or two packages, including Wellness); limited pincodes; one delivery partner; manual fulfilment with full event logging; invited subscribers |
| Entry | Stages 2–4 passed; **regulatory, tax and privacy sign-off** (doc 09 §8); stock received and QC-passed |
| Measure | Claim rate, dispatch time, failure, RTO and replacement rates, support contacts, actual landed cost, contribution (doc 08) |
| Exit (gate) | Measured unit economics reviewed; operational issues resolved; decision on hybrid or included model |

### Stage 6: Scale

| | |
|---|---|
| Scope | Supplier partnerships; courier API integration (status sync, labels); automated pick lists; inventory forecasting; more pincodes; mobile parity (claim and preferences) |
| Entry | Pilot exit approved |

---

## 3. Blockers and decisions

| # | Item | Blocks |
|---|---|---|
| B1 | Payments paused; subscriptions held | Stages 4–6 |
| B2 | USD-only plan currency | Stage 4 |
| B3 | No one-time payments (Model B) | Stage 4 (if Model B) |
| B4 | Single admin role | Stage 3 |
| B5 | Order retention vs. account deletion | Stage 3 |
| B6 | Regulatory, tax and privacy review | Stage 5 |
| B7 | No suppliers, costs or prices yet | Stage 1 exit |
| B8 | No mobile commerce or shared package | Stage 6 parity |

Owner decisions made (doc 01 §10.1): Model B pilot then hybrid; no gifting in the pilot; Wellness box always offered. B3 (one-time payments) is therefore required for the pilot.

Still open (doc 01 §10.2): eligible plans, cadence, pilot geography and partner, support channel.

---

## 4. Risks

| Risk | Impact | Mitigation |
|---|---|---|
| Payments restoration slips | CareBox cannot launch | Stages 1–3 proceed independently; no launch dates promised |
| Real costs exceed willingness to pay | Negative contribution | Model B pilot; calculator sensitivity; adjust packages before scale |
| Privacy incident involving menstrual or dietary data | Trust damage, legal exposure | Owner-only preferences, SKU-only pick lists, audit, minimal retention |
| Regulatory gap (food, labelling) | Enforcement, recall | Professional sign-off before pilot; conservative catalogue (no claims, sealed goods only) |
| Fraud (claim-and-cancel, replacements) | Cost leakage | Doc 06 §6 controls; monitoring |
| Heat-sensitive food damage | Complaints, waste | Seasonal substitution rules; storage policy |
| Operational overload in manual pilot | Delays | Cap pilot volume; clear SOPs (doc 09) |

---

## 5. What this documentation does **not** do

- It does not create, modify or execute any migration or SQL.
- The documentation itself does not change application code, payments or subscriptions. The separately approved Stage 2 prototype added one flag (`carebox: 'disabled'`) and a development-only preview route; payments and subscriptions are unchanged.
- It does not set prices, choose suppliers or promise delivery times.

Stage 1 decisions D1–D3 are approved (doc 01 §10.1). The next gate is the Stage 2 usability review of the prototype, then Stage 3 once the subscription restoration (Option B) design is approved.
