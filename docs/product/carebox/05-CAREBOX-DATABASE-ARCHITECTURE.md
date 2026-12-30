# SIRILA CareBox — Database Architecture

**Status:** Proposed schema, **for review only**. No SQL file has been created or executed. Table names are proposals.

**Hard rules followed:**

- Approved migrations `0001–0027b` are not modified.
- Held migrations `0028–0054` are not applied.
- A future CareBox migration must come **after** the subscription and payment layer is restored in its final, secure form (Option B consolidated migration; doc 06 §1).

---

## 1. Reuse analysis

| Existing / held object | Reusable? | How |
|---|---|---|
| `auth.users` (existing) | Yes | Owner FK for user-owned tables (`on delete` behaviour per §5). |
| `public.profiles` (existing) | Partly | Display name only. **No** address or phone added here: keeps identity minimal and avoids widening the 0027a column grants. |
| `public.is_admin()` (existing) | Yes | Super-admin check; role assignment only. |
| Admin RPC pattern 0021/0027 (existing) | Yes | `security definer`, pinned `search_path`, revoke from `anon`, grant to `authenticated`, check role first. |
| `account_deletion_*`, `_purge_user_wellness_data` (existing, 0027b) | Extend | CareBox purge/pseudonymise step (§5). CareBox is **not** wellness data and is not added to the wellness purge. |
| `plans` (held 0043–0045) | Yes, after restoration | Eligibility references `plans.id`. **Currency constraint `'USD'` must become INR-capable** first. |
| `plan_entitlements` + `feature_catalog` (held) | Partly | A `carebox` feature key can flag "plan includes CareBox", but cadence and package need a dedicated table (§3.12). |
| `subscriptions` (held) | Yes, read-only from CareBox | Eligibility snapshot at issuance. One row per user, so not a period history. |
| `subscription_events` (held) | Yes | Source of truth for issuance: the verified `subscription.charged` / activation event and its `provider_event_id` / payment id give the **period key**. |
| Storage | New bucket | `carebox-product-images` (public read, admin write). |

**Nothing** for addresses, products, orders, inventory or suppliers exists. All of it is new.

---

## 2. Entity relationship overview

```mermaid
erDiagram
  auth_users ||--o{ carebox_addresses : owns
  auth_users ||--o| carebox_preferences : owns
  auth_users ||--o{ carebox_entitlements : "is granted"
  plans ||--o{ carebox_plan_benefits : offers
  carebox_packages ||--o{ carebox_plan_benefits : "is offered by"
  carebox_packages ||--o{ carebox_package_items : contains
  carebox_products ||--o{ carebox_product_variants : has
  carebox_product_variants ||--o{ carebox_package_items : "allowed in slot"
  carebox_entitlements ||--o{ carebox_orders : "fulfilled by"
  carebox_orders ||--o{ carebox_order_items : contains
  carebox_orders ||--o{ carebox_delivery_events : logs
  carebox_orders ||--o| carebox_orders : "replacement of"
  carebox_product_variants ||--o{ carebox_inventory_lots : stocked_as
  carebox_inventory_lots ||--o{ carebox_inventory_movements : moves
  carebox_suppliers ||--o{ carebox_inventory_lots : supplies
  carebox_order_items }o--o| carebox_inventory_lots : "picked from"
```

---

## 3. Tables

Conventions:

- `id uuid primary key default gen_random_uuid()`.
- `created_at` / `updated_at timestamptz not null default now()`, with an `updated_at` trigger.
- Money is `numeric(12,2)` + `currency char(3)`.
- Status columns are `text` with `check`.
- RLS is enabled on every table.

### 3.1 `carebox_suppliers`

- **Purpose:** supplier master data.
- **Key columns:** `name`, `gstin` (nullable), `contact_name`, `contact_email`, `contact_phone`, `documents jsonb` (licence and certificate refs + expiry), `is_active`, `notes`.
- **Constraints:** `name` non-blank; `gstin` format check if present.
- **Indexes:** `unique (lower(name))`.
- **RLS:** no client policies; access via RPCs (`carebox_inventory`, `admin`).
- **Retention:** keep while referenced; supplier records are business records (statutory period, doc 07 §7).

### 3.2 `carebox_products`

- **Purpose:** catalogue product (brand-level item).
- **Key columns:** `name`, `category` (check: `menstrual_care`, `hygiene`, `personal_care`, `comfort_accessory`, `food`, `stationery`, `merchandise`, `brand_insert`), `description`, `brand`, `storage_requirements`, `safety_notes`, `allergen_declaration` (required when `category='food'`), `certifications jsonb`, `is_active`, `verified_by uuid`, `verified_at`, `copy_reviewed_at`.
- **Constraints:** `check (category <> 'food' or allergen_declaration is not null)`. Product cannot be active unless `verified_at is not null`.
- **Indexes:** `(category, is_active)`.
- **RLS:** `select` for `anon` and `authenticated` **only** on `is_active and verified_at is not null`, and only through a public view `carebox_catalog_public` exposing public columns. Writes via RPCs (`carebox_catalog`).
- **Retention:** soft-retire (`is_active=false`); never hard-delete once referenced by an order snapshot.

### 3.3 `carebox_product_variants`

- **Purpose:** sellable/stockable unit (SKU).
- **Key columns:** `product_id` FK → products, `sku`, `attributes jsonb` (e.g. `{"size":"large","pack":"night"}`), `units_per_pack int`, `mrp numeric`, `procurement_cost numeric` (internal), `selling_price numeric` (nullable), `currency`, `reorder_level int`, `is_active`, `image_paths text[]`, `image_alt text[]`.
- **Constraints:** `unique (sku)`; `units_per_pack > 0`; prices ≥ 0; `cardinality(image_paths) = cardinality(image_alt)`.
- **Indexes:** `(product_id)`, `(is_active)`.
- **RLS:** public view excludes `procurement_cost`. Writes via RPC.
- **Retention:** as products.

### 3.4 `carebox_packages`

- **Purpose:** a versioned package definition (Mini, Comfort, Signature, Wellness).
- **Key columns:** `slug`, `version int`, `name`, `tier` (check: `mini`, `comfort`, `signature`, `wellness`), `contains_menstrual_products boolean`, `description`, `status` (check: `draft`, `active`, `retired`), `addon_price numeric` (nullable), `currency`, `price_verified_at`, `price_verified_by`.
- **Constraints:** `unique (slug, version)`; at most one active version per slug: `create unique index … on (slug) where status = 'active'`.
- **RLS:** public view of active packages; price exposed **only** when `price_verified_at is not null`.
- **Retention:** retire, never delete once ordered.

### 3.5 `carebox_package_items`

- **Purpose:** slots in a package version and the variants allowed in each slot.
- **Key columns:** `package_id` FK, `slot_key` (e.g. `menstrual_pads`, `treat`, `comfort_accessory`), `variant_id` FK, `quantity int`, `is_default boolean`, `is_substitute boolean`, `preference_rule jsonb` (how a preference maps to this variant, e.g. `{"pad_size":"large","pack":"night"}`).
- **Constraints:** `quantity > 0`; `unique (package_id, slot_key, variant_id)`; exactly one default per slot (partial unique index `where is_default`).
- **RLS:** public read via view for active packages (no costs). Writes via RPC.
- **Retention:** with package version.

### 3.6 `carebox_addresses`

- **Purpose:** user delivery addresses.
- **Key columns:** `user_id` FK → `auth.users` **on delete cascade**, `recipient_name`, `phone` (E.164), `line1`, `line2`, `landmark`, `city`, `state`, `pincode` (6 digits), `country default 'IN'`, `is_default`.
- **Constraints:** `pincode ~ '^[1-9][0-9]{5}$'`; one default per user (partial unique index).
- **Indexes:** `(user_id)`.
- **RLS:** user can `select/insert/update/delete` own rows (`auth.uid() = user_id`), with column grants as in the 0027a pattern. No admin policy; orders carry an address **snapshot** instead.
- **Retention:** deleted with the account or by the user at any time.

### 3.7 `carebox_preferences`

- **Purpose:** optional personalisation. **Sensitive.**
- **Key columns:** `user_id` PK/FK → `auth.users` **on delete cascade**, `wants_menstrual_products` (nullable boolean: null = undecided), `menstrual_product_types text[]`, `pad_size`, `pack_type`, `chocolate_preference`, `food_exclusions text[]`, `food_exclusions_other text` (≤ 200 chars), `personal_care_exclusions text[]`, `personal_care_other text` (≤ 200), `preferred_tier`, `updated_at`.
- **Constraints:** enum-style checks on every coded field; length limits on free text.
- **RLS:** owner full CRUD. **No** admin or staff policy. The privacy role reads only through `carebox_privacy_view_preferences(user_id, reason)`, which writes an audit row first.
- **Retention:** until the user deletes them or the account is deleted. Never copied into analytics.

### 3.8 `carebox_entitlements`

- **Purpose:** a server-issued right to one CareBox for one subscription period (or one paid add-on purchase).
- **Key columns:**
  - `user_id` FK → `auth.users`;
  - `source_type` (check: `plan_period`, `addon_purchase`, `goodwill`);
  - `source_ref text`: the **period key**, e.g. Razorpay payment id of the verified charge, or add-on payment id;
  - `plan_id` (nullable, FK → `plans`), `billing_interval`, `period_start`, `period_end`;
  - `package_slug`, `package_version` (the benefit offered);
  - `status` (check: `eligible`, `available`, `claimed`, `cancelled`, `expired`, `revoked`);
  - `claim_deadline` (nullable), `issued_by_event_id` (FK → `subscription_events.id`, nullable for add-on/goodwill);
  - `revoked_reason`.
- **Constraints:**
  - `unique (source_type, source_ref)`: **one entitlement per period or payment** (idempotent issuance);
  - `unique (user_id, source_type, period_start)` where `source_type='plan_period'` (defence in depth);
  - `check (source_type <> 'plan_period' or (plan_id is not null and period_start is not null))`.
- **Indexes:** `(user_id, status)`.
- **RLS:** owner `select` only. **No** client insert, update or delete. Issued only by `carebox_issue_entitlement(...)` (`security definer`, called from the subscription verification and webhook paths), or by admin `goodwill` RPC with a reason.
- **Retention:** business record (statutory period); pseudonymised on account deletion (§5).

### 3.9 `carebox_orders`

- **Purpose:** a fulfilment order.
- **Key columns:**
  - `order_ref` (unique, random, e.g. `CB-7KQ4M2`);
  - `user_id` (nullable after pseudonymisation), `entitlement_id` FK;
  - `order_kind` (check: `primary`, `replacement`), `replaces_order_id` FK → `carebox_orders` (nullable);
  - `package_slug`, `package_version`;
  - `status` (check: `order_created`, `processing`, `packed`, `dispatched`, `delivered`, `failed`, `returned`, `replacement_required`, `cancelled`, `refunded`);
  - `address_snapshot jsonb` (recipient, phone, lines, city, state, pincode);
  - `personal_note text` (≤ 240; Signature orders only, printed in the member's own box);
  - `currency`, `subtotal`, `discount`, `shipping`, `tax`, `total` (all server-computed);
  - `payment_ref` (nullable, add-on), `delivery_partner`, `tracking_ref`;
  - `idempotency_key uuid`, `created_at`.
- **Constraints:**
  - `unique (order_ref)`; `unique (user_id, idempotency_key)`;
  - **one primary order per entitlement:** `create unique index … on (entitlement_id) where order_kind = 'primary' and status <> 'cancelled'`;
  - `check (order_kind = 'primary' or replaces_order_id is not null)`;
  - money ≥ 0; `total = subtotal - discount + shipping + tax`.
- **Indexes:** `(status, created_at)`, `(user_id, created_at desc)`.
- **RLS:** owner `select` own orders (a view hides internal columns). No client writes. Staff access via role-checked RPCs; address masking applied per role inside the RPC.
- **Retention:** statutory period for invoices and records (to be confirmed, doc 07 §7). On account deletion: pseudonymise (`user_id → null`, address and personal note replaced with a redaction marker, keeping pincode region for analytics if approved).

### 3.10 `carebox_order_items`

- **Purpose:** **immutable snapshot** of what was ordered.
- **Key columns:** `order_id` FK **on delete cascade**, `variant_id` FK (nullable, `on delete set null`), `sku`, `product_name`, `variant_label`, `category`, `quantity`, `unit_mrp`, `unit_price`, `unit_cost_snapshot` (internal), `lot_id` (set at pick), `slot_key`.
- **Constraints:** quantity > 0; trigger blocks `update` of snapshot columns after insert (only `lot_id` may be set once).
- **RLS:** owner `select` via order view (no cost columns). No client writes.
- **Retention:** with order.

### 3.11 `carebox_delivery_events`

- **Purpose:** append-only order event log (status transitions, dispatch info, notes).
- **Key columns:** `order_id` FK, `from_status`, `to_status`, `event_type`, `actor_user_id` (nullable for system), `actor_role`, `details jsonb` (courier, tracking ref, failure reason), `occurred_at`.
- **Constraints:** valid transition check performed by the RPC (state machine in doc 06 §4). Trigger blocks `update` and `delete`.
- **Indexes:** `(order_id, occurred_at)`.
- **RLS:** owner `select` of user-safe event types via view. No client writes.
- **Retention:** with order.

### 3.12 `carebox_plan_benefits`

- **Purpose:** which plans include which package, and how often.
- **Key columns:** `plan_id` FK → `plans`, `billing_interval` (`monthly`/`yearly`), `package_slug`, `boxes_per_period int`, `every_n_periods int default 1`, `claim_window_days int` (nullable), `is_active`, `effective_from`, `effective_to`.
- **Constraints:** `boxes_per_period between 1 and …`; `every_n_periods >= 1`; non-overlapping effective ranges per `(plan_id, billing_interval)` (exclusion constraint).
- **RLS:** public read of active benefits (for eligibility display). Writes via RPC (`carebox_catalog`, `admin`).
- **Retention:** keep history.

### 3.13 Inventory: `carebox_inventory_lots` and `carebox_inventory_movements`

Proposed name mapping: "carebox_inventory" → lots plus a derived stock view.

**`carebox_inventory_lots`**

- **Key columns:** `variant_id` FK, `supplier_id` FK, `lot_code`, `expiry_date` (nullable), `received_at`, `unit_cost`, `quantity_on_hand int`, `quantity_reserved int`, `status` (check: `available`, `quarantined`, `recalled`, `expired`, `depleted`).
- **Constraints:** `quantity_on_hand >= 0`; `quantity_reserved between 0 and quantity_on_hand`; `unique (variant_id, lot_code)`.
- **Indexes:** `(variant_id, status, expiry_date)` for FEFO.

**`carebox_inventory_movements`** (append-only ledger)

- **Key columns:** `lot_id` FK, `movement_type` (check: `receipt`, `reserve`, `release`, `issue`, `return`, `adjustment`, `write_off`), `quantity int` (signed), `order_id` (nullable), `reason`, `actor_user_id`, `occurred_at`.
- **Constraints:** `quantity <> 0`; `reason` required for `adjustment` and `write_off`. Trigger blocks `update` and `delete`.

**Derived:** `carebox_stock_levels` view = per variant: on hand, reserved, available, next expiry.

- **Transaction safety:** every stock change runs inside one RPC that (1) `select … for update` the lot rows, (2) checks availability, (3) updates lot counters, (4) inserts the movement, all in one transaction. Reservation happens at claim, issue at dispatch, release at cancel.
- **RLS:** no client access. RPC-only for `carebox_inventory` / `carebox_fulfilment`; read for `finance` and `admin`.
- **Retention:** statutory period (stock records).

### 3.14 Access control and audit

**`carebox_staff_roles`**

- **Key columns:** `user_id` FK → `auth.users` **on delete cascade**, `role` (check: `carebox_catalog`, `carebox_fulfilment`, `carebox_inventory`, `carebox_support`, `carebox_finance`, `carebox_privacy`), `granted_by`, `granted_at`.
- **Constraints:** `primary key (user_id, role)`.
- **Function:** `has_carebox_role(p_role text) returns boolean`, `security definer stable`, same shape as `is_admin()`.
- **RLS:** no client policies. Grant and revoke only via `admin`-checked RPCs.

**`carebox_audit_log`** (append-only)

- **Key columns:** `actor_user_id`, `actor_role`, `action` (e.g. `view_preferences`, `price_change`, `role_grant`), `subject_user_id` (nullable), `subject_id`, `reason` (required for `view_preferences`), `occurred_at`.
- **RLS:** read for `admin` and `carebox_privacy` via RPC.
- **Retention:** proposal 3 years; to be confirmed.

### 3.15 Storage: `carebox-product-images`

- Public read (product photography only, no user content); write and delete only via signed upload from a catalogue-role RPC.
- Paths: `products/<product_id>/<uuid>.avif`. Not user-owned, so excluded from `account_deletion_storage_objects`.

---

## 4. Key server functions (proposed signatures)

| Function | Caller | Behaviour |
|---|---|---|
| `carebox_issue_entitlement(p_user_id, p_source_type, p_source_ref, p_event_id)` | Internal: subscription verify/webhook functions (service path) | Verifies subscription state and plan benefit; `insert … on conflict (source_type, source_ref) do nothing`; returns entitlement. |
| `carebox_claim(p_entitlement_id, p_address_id, p_package_slug, p_idempotency_key)` | Authenticated user | Locks the entitlement `for update`; checks owner, status `available`, deadline, package allowed, pincode serviceable; resolves preferences → SKUs; reserves stock (FEFO); snapshots address and items; computes totals; inserts order + event; sets entitlement `claimed`. Atomic. Repeats with the same key return the same order. |
| `carebox_transition_order(p_order_id, p_to_status, p_details)` | Staff role | Validates the state machine and role; writes the event; moves inventory as required. |
| `carebox_request_replacement(p_order_id, p_reason)` / `carebox_approve_replacement(...)` | support / fulfilment | Creates a `replacement` order linked to the original; never a second primary. |
| `carebox_privacy_view_preferences(p_user_id, p_reason)` | `carebox_privacy` | Inserts the audit row, then returns the preferences. |
| `carebox_receive_stock`, `carebox_adjust_stock` | inventory | Locked, ledgered changes. |
| `carebox_admin_analytics(p_from, p_to)` | finance / admin | Aggregates with small-cell suppression. |

All functions follow the 0021 hardening:

- `security definer`, `set search_path = public`;
- `revoke all … from public, anon`;
- `grant execute … to authenticated` (role check inside), or no client grant for internal functions.

---

## 5. Account deletion integration

| Table | On account deletion |
|---|---|
| `carebox_addresses`, `carebox_preferences` | Delete (cascade). |
| `carebox_staff_roles` | Delete (cascade). |
| `carebox_entitlements` | Pseudonymise: `user_id → null` (FK `on delete set null`), keep source and period for audit. |
| `carebox_orders` | Pseudonymise: `user_id → null`, redact address snapshot and personal note, keep items, totals and tax for the statutory period. **Needs legal confirmation** (doc 07 §7). |
| `carebox_delivery_events`, `carebox_order_items`, inventory | Keep (no personal data beyond the actor id of staff). |

FKs to `auth.users` on business records must be `on delete set null`, **never** `restrict`. This avoids repeating finding SUB-3, where `subscription_events … on delete restrict` blocks account deletion.

---

## 6. Security checklist (traceability to requirements)

| Requirement | Mechanism |
|---|---|
| Users access only their own orders and preferences | RLS `auth.uid() = user_id` on addresses and preferences; order and entitlement access via owner views. |
| Users cannot self-create entitlements | No client insert policy; issuance only via internal function from verified payment events. |
| Users cannot modify fulfilment status | No client update policy; transitions via staff RPCs. |
| Admin operations server-authorised | `is_admin()` / `has_carebox_role()` inside every RPC. |
| Order items snapshot | Immutable `carebox_order_items` columns (trigger). |
| Price and eligibility server-side | `carebox_claim` computes totals; the client sends no price. |
| Inventory transaction-safe | Row locks + ledger in one transaction; non-negative checks. |
| Sensitive preferences restricted | Owner-only RLS; privacy-role RPC with mandatory reason + audit. |
| Auditable | Append-only events, movements and audit log (update/delete blocked by trigger). |
