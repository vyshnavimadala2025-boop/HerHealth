# SIRILA CareBox — Admin Experience

**Status:** Proposed. The admin area today has these pages:

- `/admin` (overview), `/admin/users`, `/admin/users/:id`, `/admin/feature-usage`, `/admin/activity`, `/admin/feedback`, `/admin/health`, `/admin/settings`;
- `/admin/plans` and `/admin/subscriptions`, both hidden while payments are paused.

There is **one** admin role (`admin_roles.role = 'admin'`). Everything below is new.

---

## 1. Module map (proposed routes)

| Route | Area | Purpose |
|---|---|---|
| `/admin/carebox` | Overview | KPIs, alerts (low stock, expiring batches, failed deliveries), work queues |
| `/admin/carebox/products` | Products | Catalogue: products, variants, images, verification |
| `/admin/carebox/packages` | Packages | Compose packages, quantities, pricing, plan eligibility |
| `/admin/carebox/orders` | Orders | Queue, detail, status transitions, tracking, exceptions |
| `/admin/carebox/inventory` | Inventory | Stock levels, receipts, adjustments, batches, expiry |
| `/admin/carebox/suppliers` | Suppliers | Supplier records and documents |
| `/admin/carebox/analytics` | Analytics | Orders, fulfilment, failures, demand, consumption, margin |
| `/admin/carebox/audit` | Audit | Read-only event log, including sensitive-data access |

Every page is a lazy route inside the existing admin shell, guarded by `RequireAdmin` **plus** a role-specific guard. The UI guard is convenience only; every RPC re-checks the role server-side.

---

## 2. Role-based access

### 2.1 Proposed roles

Today `admin_roles` allows only `'admin'`. Two options for adding CareBox roles:

- **(a)** Widen the `admin_roles.role` check and allow multiple rows per user. This changes the primary key and touches an approved table.
- **(b) Recommended:** a new table `carebox_staff_roles (user_id, role)` (doc 05 §3.14) and a function `has_carebox_role(text)`. This leaves `admin_roles` and IR-03 untouched.

| Role | Purpose |
|---|---|
| `carebox_catalog` | Products, variants, images, packages, pricing |
| `carebox_fulfilment` | Order queue, pick/pack, status updates, tracking, exceptions |
| `carebox_inventory` | Stock receipts, adjustments, batches, suppliers |
| `carebox_support` | View orders (masked personal data), initiate replacement requests |
| `carebox_finance` | Analytics, costs and margins (aggregates) |
| `carebox_privacy` | View raw sensitive preferences, case by case, with reason logged |
| `admin` (existing) | Assign or revoke CareBox roles; full catalogue and analytics. **Not** automatic access to sensitive preferences. |

### 2.2 Permission matrix

| Capability | catalog | fulfilment | inventory | support | finance | privacy | admin |
|---|:-:|:-:|:-:|:-:|:-:|:-:|:-:|
| Products / variants / images | ✎ | 👁 | 👁 | 👁 | 👁 | — | ✎ |
| Package composition and pricing | ✎ | 👁 | 👁 | 👁 | 👁 | — | ✎ |
| Plan eligibility mapping | ✎ | — | — | — | 👁 | — | ✎ |
| Order queue and items (SKUs) | 👁 | ✎ | 👁 | 👁 | 👁 agg. | — | 👁 |
| Delivery address on order | — | 👁 (for dispatch) | — | 👁 masked | — | — | 👁 masked |
| Personal note card (Signature, member's own box) | — | 👁 (to print) | — | — | — | — | — |
| Status transitions / tracking | — | ✎ | — | — | — | — | — |
| Replacement request | — | ✎ approve | — | ✎ create | — | — | ✎ approve |
| Stock receipts / adjustments | — | — | ✎ | — | 👁 | — | 👁 |
| Suppliers | 👁 | — | ✎ | — | 👁 | — | ✎ |
| Costs and margins | 👁 | — | 👁 | — | 👁 | — | 👁 |
| **Raw preferences** (menstrual type, food and personal-care exclusions, free text) | — | — | — | — | — | 👁 logged | — |
| Audit log | — | — | — | — | — | 👁 | 👁 |
| Assign CareBox roles | — | — | — | — | — | — | ✎ |

✎ = create/update · 👁 = read · — = no access · agg. = aggregates only

**How fulfilment works without seeing preferences:** at claim time the server resolves preferences into concrete **order item SKUs** (doc 05 §3.8). Packers see "Pads, Large, Night, 8 pcs (SKU …)". That is necessary to pack, but it is an item list, not a preference profile, and it carries no exclusion labels or free text. Raw preferences stay in `carebox_preferences`, readable only by the user and the privacy role.

---

## 3. Screens

### 3.1 Overview (`/admin/carebox`)

- KPI tiles: orders today/week, awaiting processing, dispatched, delivered, failed (last 30 days). Each shows "—" when unavailable, never `0` as a placeholder (same rule as the Lifestyle Score).
- Alerts: low stock (below reorder level per SKU), batches expiring within the configured window, failed deliveries awaiting a decision, replacement requests pending.
- Work queues with counts linking to filtered order lists.

### 3.2 Products (`/admin/carebox/products`)

- Table: name, category, variants, active, verification status, stock (derived), next expiry.
- Product editor: name, category, description (copy-review checkbox: "no therapeutic claims"), images (upload → `carebox-product-images` bucket, alt text required), variants (SKU, attributes, quantity per unit, MRP), safety notes, storage, allergen declaration, certifications, active toggle.
- **Verification:** a product is usable in packages only when brand, supplier, MRP, quantity and (food) allergens are verified. This records `verified_by` and `verified_at`.
- Disable product: blocked from new orders; existing orders keep their snapshot.

### 3.3 Packages (`/admin/carebox/packages`)

- Package list: Mini, Comfort, Signature, Wellness. Status: draft / active / retired.
- Composer: slots ("Menstrual care: pads", "Treat", "Comfort accessory") → allowed variants per slot (for preference resolution) → quantity per slot → allowed substitutes.
- Pricing: base package price (add-on), price verified toggle (`price_verified_at`). Optional per-plan inclusion.
- **Plan eligibility:** link packages to plans and billing intervals, with cadence (doc 06 §3).
- Versioning: editing an active package creates a new version; orders keep the version they were created with.

### 3.4 Orders (`/admin/carebox/orders`)

- Filters: status, package, date, exception type, pincode region.
- Order detail:
  - entitlement verification panel ("Verified from subscription event <type> on <date>", period key, plan);
  - items (SKU snapshot), address (role-dependent masking), personal note card (fulfilment only, Signature orders only);
  - event timeline;
  - actions allowed by the state machine (doc 06 §4).
- **Status actions** (each calls an RPC that validates the transition and writes `carebox_delivery_events`): Start processing → Mark packed → Dispatch (courier, tracking reference required) → Mark delivered (with source: courier confirmation / customer confirmation) → Mark failed (reason) → Mark returned → Request replacement → Approve replacement → Cancel (reason) → Mark refunded (only when a payment refund is recorded).
- Bulk actions: print pick lists and packing slips (no preference labels), export dispatch manifest.
- Assign delivery partner per order or batch.

### 3.5 Inventory (`/admin/carebox/inventory`)

- Stock table per SKU: on hand, reserved, available, reorder level, batches (lot, expiry, quantity).
- **Stock in:** supplier, invoice reference, SKU, lot, expiry, quantity, unit cost → movement `receipt`.
- **Stock out:** automatic on dispatch (`issue`), from reservation.
- **Adjustment:** quantity ± with a mandatory reason (damage, expiry write-off, count correction, recall) → movement `adjustment`.
- FEFO (first-expiry, first-out) batch suggestion on pick lists.
- Alerts: low stock, expiring within N days (configurable), expired stock still on hand.

### 3.6 Suppliers (`/admin/carebox/suppliers`)

- Name, GSTIN (if applicable), contact, products supplied, documents (licences, certificates, test reports) with expiry dates, quality rating notes, active flag.

### 3.7 Analytics (`/admin/carebox/analytics`)

| Metric | Definition |
|---|---|
| Total orders | Orders created in the range (excluding cancelled before processing; shown separately) |
| Orders by package | Count per package and version |
| Fulfilment rate | Delivered ÷ (orders past processing) |
| On-time dispatch | Dispatched within SLA ÷ dispatched |
| Delivery failures | Failed ÷ dispatched; by reason and partner |
| Product demand | Units ordered per SKU and variant (from order items) |
| Inventory consumption | Issue movements per SKU over time; days of cover |
| Gross margin | (Revenue attributed − product cost − packaging − shipping − payment fees − handling) per order; doc 08 formulas. Included-benefit orders use the configured revenue attribution. |
| Entitlement claim rate | Claimed ÷ issued |

All analytics are aggregates. No analytics view exposes individual preferences. Small cells (n < 5) for preference-derived variant demand are suppressed to prevent re-identification.

### 3.8 Audit (`/admin/carebox/audit`)

- Read-only, filterable. Shows order transitions, inventory movements, price changes, role grants and **every** sensitive-preference view (who, when, reason, which user).

---

## 4. Workflows

### 4.1 Daily fulfilment

```mermaid
sequenceDiagram
  participant Q as Order queue
  participant F as Fulfilment operator
  participant S as Server (RPCs)
  participant I as Inventory
  Q->>F: Orders in "order_created"
  F->>S: start_processing(order)
  S->>I: confirm reservation (FEFO lots)
  F->>F: pick + pack (packing slip, no preference labels)
  F->>S: dispatch(order, courier, tracking_ref)
  S->>I: issue movement (reserved → out)
  S-->>Q: status dispatched + event
  F->>S: mark_delivered(order, source)
```

### 4.2 Failed delivery

1. Courier reports failure → operator marks `failed` with reason (address issue / unavailable / refused / lost / damaged).
2. Decision: re-attempt (same order, new dispatch event), return to warehouse (`returned` → stock back via `return` movement if the goods can be resold; otherwise write off), or replacement (new order linked to the original, doc 06 §5).
3. User is notified with plain wording; no blame language.

### 4.3 Product recall

1. Inventory marks the affected lot `recalled` → automatic hold on reservations from that lot.
2. Report lists orders containing the lot (from order-item lot snapshots).
3. Privacy-safe outreach to affected users; replacements as needed. Full process in doc 09 §6.
