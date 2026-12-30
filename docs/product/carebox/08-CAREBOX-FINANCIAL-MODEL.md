# SIRILA CareBox — Financial Model

**Status:** Model structure only. **No cost, price, fee or tax value in this document is real.** Every input is a named assumption to be filled in from supplier quotes, courier rate cards, the payment provider's agreement and a chartered accountant's advice. The document makes no claim that any package or model is profitable.

---

## 1. Inputs (per package)

| Symbol | Input | Unit | Source to fill from |
|---|---|---|---|
| `Σ(c_i × q_i)` = **P** | Product procurement cost: unit cost × quantity for each item, including non-recoverable tax | ₹ / box | Supplier quotes |
| **K** | Packaging: rigid box, sleeve, tissue, insert card, affirmation card, outer carton, tape, seal | ₹ / box | Packaging quotes |
| **H** | Handling: pick-pack labour (minutes × rate) + warehouse/storage allocation + QC | ₹ / box | Ops time study |
| **S** | Shipping: weighted average across delivery zones, by box weight and volume | ₹ / box | Courier rate card |
| **f%**, **f₀** | Payment processing: percentage fee and any fixed fee, plus tax on fees | % and ₹ | Payment agreement |
| **g** | Output GST rate applicable to the box. **Mixed vs. composite supply treatment must be confirmed by a CA**: items may carry different rates (some menstrual products have specific GST treatment). | % | Tax adviser |
| **r_f** | Delivery failure rate | % of dispatched | Pilot data |
| **r_r** | Replacement rate (damaged, wrong, defective) | % of delivered | Pilot data |
| **r_x** | Return-to-origin rate | % of dispatched | Pilot data |
| **W** | Write-off allowance (expiry, damage in storage) | % of P | Inventory data |
| **Pr** | Selling price incl. GST (add-on model) | ₹ / box | Pricing decision |
| **Δ** | Incremental subscription price attributed to CareBox (included model) | ₹ / period | Pricing decision |
| **k** | Claim rate (claimed ÷ issued entitlements) | % | Pilot data |
| **n** | Boxes per period (cadence; doc 06 §3.2) | boxes / period | Plan configuration |

---

## 2. Unit cost of one delivered box

```
Base cost         B = P × (1 + W) + K + H + S
Failure/return    A = r_f × S  +  r_x × (S + H)  +  r_r × (P + K + H + S)
Landed cost       L = B + A
```

`A` covers re-shipping failed deliveries, return-to-origin handling and replacement boxes. Refine it after the pilot with actual outcomes; recoverable stock on returns reduces it.

---

## 3. Model A: included benefit

CareBox is part of selected plans. The box is paid for by the subscription price.

```
Net incremental revenue per period   N_A = Δ / (1 + g_sub)  −  (f% × Δ + f₀_share)
Expected CareBox cost per period     E_A = n × k × L
Contribution per subscriber-period   C_A = N_A − E_A
Break-even incremental price         Δ* such that N_A(Δ*) = n × k × L
```

`g_sub` is the GST rate on the subscription itself. Bundling a physical good into a digital subscription may change the tax treatment, so a CA must review this.

**Risks specific to A:**

- Cost is committed before demand is known. Any change to supplier or shipping costs hits plan margins directly.
- Claim-and-cancel on monthly plans: one box can exceed one month's incremental revenue. Doc 06 §3.2 controls this with cadence and minimum paid periods.
- High claim rates (k → 100%) are good for users but raise `E_A`. Model with k = 100% as the worst case.

---

## 4. Model B: optional add-on

The user pays separately for a CareBox, and only active subscribers can buy.

```
Net revenue per box     N_B = Pr / (1 + g)
Payment fees            F_B = f% × Pr + f₀
Contribution per box    C_B = N_B − F_B − L
Contribution margin     m_B = C_B / N_B
Break-even price        Pr* = (1 + g) × (L + f₀) / (1 − f% × (1 + g))
```

**Risks specific to B:**

- Requires a one-time payment flow that does not exist today (doc 06, P6).
- Lower uptake than an included benefit. Demand is unknown until the pilot.
- Price must stay credible against MRPs of the contents (consumer perception, plus Legal Metrology rules on MRP display for combination packs: review).

---

## 5. Hybrid

Example: Signature is included in yearly plans (`n` per year), and Mini, Comfort and Wellness are add-ons for any active subscriber.

```
Contribution per yearly subscriber = C_A(yearly, Signature) + Σ over add-on purchases C_B(package)
```

Hybrid gives premium plans a tangible benefit while keeping most box volume self-funding.

---

## 6. Comparison and launch recommendation

| Criterion | A: included | B: add-on | Hybrid |
|---|---|---|---|
| Demand certainty | Low (bundled, hard to read) | High (each sale is a signal) | Medium |
| Cost exposure | Committed per subscriber | Per sale, priced in | Mixed |
| Cost-change resilience | Low (plan price is sticky) | High (box price adjustable) | Medium |
| Abuse surface | Higher (claim-and-cancel, trials) | Lower (paid per box) | Medium |
| Engineering prerequisites | Subscription restore + entitlement issuance | Subscription restore + **new one-time payments** + orders | Both |
| Operational complexity | Entitlement accounting across renewals, refunds, upgrades | Simpler order and refund logic | Highest |
| User perception | Strong perceived value | "Another purchase" | Strong for premium |

**Recommendation for the pilot: Model B (paid add-on for active subscribers).**

> **Status: accepted by the owner on 2026-12-30** (doc 01 §10.1, D1). The pilot uses Model B and moves to the hybrid once pilot data is measured. The alternative below was not chosen.

This recommendation is about limiting risk, not a profitability claim:

1. Every box's cost is covered by its own price, so the pilot measures **real** costs, willingness to pay and failure rates without fixing a liability into plan prices.
2. Refunds and cancellations attach to one order, not to subscription periods.
3. Pilot data provides the inputs (L, k, r_f, r_r, r_x) needed to price an included benefit responsibly.

**Then:** move to a **Hybrid** (an included box in yearly plans, at a cadence the data supports) once contribution is measured. Pure Model A is not recommended at launch.

If the owner prefers to avoid building one-time payments before the pilot, the alternative is **Model A limited to yearly plans, with `n = 1`**. It reuses the subscription charge flow, but it carries the cost-exposure risks above.

---

## 7. Editable pricing calculator

Paste into any spreadsheet (one column per package: Mini, Comfort, Signature, Wellness). Input cells are blank on purpose.

| Row | Label | Formula / input |
|---|---|---|
| 1 | Product cost P | *input* (sum of item costs × qty) |
| 2 | Write-off allowance W | *input* (%) |
| 3 | Packaging K | *input* |
| 4 | Handling H | *input* |
| 5 | Shipping S | *input* |
| 6 | Failure rate r_f | *input* (%) |
| 7 | RTO rate r_x | *input* (%) |
| 8 | Replacement rate r_r | *input* (%) |
| 9 | Base cost B | `=B1*(1+B2)+B3+B4+B5` |
| 10 | Failure/return allowance A | `=B6*B5+B7*(B5+B4)+B8*(B1+B3+B4+B5)` |
| 11 | Landed cost L | `=B9+B10` |
| 12 | GST rate g (box) | *input* (%), confirmed by CA |
| 13 | Payment fee f% | *input* (%) |
| 14 | Fixed fee f₀ | *input* |
| 15 | Add-on price Pr (incl. GST) | *input* |
| 16 | Net revenue N_B | `=B15/(1+B12)` |
| 17 | Payment fees F_B | `=B13*B15+B14` |
| 18 | Contribution C_B | `=B16-B17-B11` |
| 19 | Contribution margin m_B | `=IF(B16=0,"",B18/B16)` |
| 20 | Break-even price Pr* | `=(1+B12)*(B11+B14)/(1-B13*(1+B12))` |
| 21 | Incremental sub price Δ | *input* |
| 22 | Subscription GST g_sub | *input* (%) |
| 23 | Claim rate k | *input* (%); test 100% |
| 24 | Boxes per period n | *input* |
| 25 | Net incremental revenue N_A | `=B21/(1+B22)-B13*B21` |
| 26 | Expected box cost E_A | `=B24*B23*B11` |
| 27 | Contribution C_A | `=B25-B26` |

**Sensitivity:** vary S (±30%), P (±20%), r_r (0–10%) and k (50–100%) and record C_B and C_A. Do not publish prices until each input is sourced.

---

## 8. Inputs still needed

| Input | Owner |
|---|---|
| Supplier quotes for each catalogue item (doc 02 §5) | Procurement |
| Packaging quotes | Packaging designer |
| Courier rate card for pilot zones | Operations |
| Payment fee schedule (one-time and subscription) | Finance |
| GST classification of each item and of the bundle | Chartered accountant |
| Pick-pack time study | Operations (pilot) |
| Failure, return and replacement rates | Pilot data |
