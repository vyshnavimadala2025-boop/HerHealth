# SIRILA CareBox — Security and Privacy

**Status:** Proposed controls. Statements about law identify **matters for professional review**. They are not compliance claims.

---

## 1. Principles

1. **Minimise.** Collect only what is needed to pack and deliver a box.
2. **Optional by default.** Every menstrual or dietary preference is optional; a non-menstrual box always exists.
3. **No inference.** CareBox never reads cycle, symptom, PCOS, pregnancy or any other wellness table to choose products.
4. **No advertising use.** Preferences, orders and wellness data are never used for advertising, profiling for marketing, or shared with partners for those purposes.
5. **No medical disclosure.** No question asks about medical conditions. Food "exclusions" are not labelled allergies or diagnoses.
6. **Need-to-know access.** Fulfilment staff see items and address, not preference profiles.
7. **Server-authoritative.** Eligibility, prices, status and stock are decided server-side.
8. **Auditable.** Every privileged action and every view of sensitive preferences is logged.

---

## 2. Data inventory and classification

| Data | Table | Class | Who can access |
|---|---|---|---|
| Name, phone, address | `carebox_addresses`; order `address_snapshot` | Personal | Owner; fulfilment (for dispatch); support (masked); courier (dispatch label only) |
| Menstrual product type, pad size, pack type | `carebox_preferences` | **Sensitive personal** (reveals menstruation-related information) | Owner; `carebox_privacy` via logged RPC |
| Food and personal-care exclusions, free text | `carebox_preferences` | **Sensitive personal** (may reveal health conditions) | Owner; `carebox_privacy` via logged RPC |
| Order items (resolved SKUs) | `carebox_order_items` | Personal (indirectly sensitive) | Owner; fulfilment; support; aggregated for analytics with small-cell suppression |
| Personal note card | `carebox_orders.personal_note` | Personal | Owner; fulfilment (to print) |
| Entitlement, plan, period | `carebox_entitlements` | Personal / financial | Owner; support; admin |
| Payment references, totals, tax | `carebox_orders` | Financial | Owner; finance (aggregate); admin |
| Wellness data (cycles, symptoms…) | Existing 19 tables | Sensitive health | **Never read by CareBox** |

Sensitivity note: Indian law (DPDP Act 2023) does not define a "sensitive" category the way the older SPDI Rules did. SIRILA should still treat menstrual and health-related preferences with the strictest controls. Confirming the current legal position is a review item.

---

## 3. Row-level security matrix

| Table | Owner (`authenticated`, `auth.uid() = user_id`) | `anon` | Staff |
|---|---|---|---|
| `carebox_addresses` | CRUD own (column grants) | — | No direct access (orders use snapshots) |
| `carebox_preferences` | CRUD own | — | Privacy role via RPC only |
| `carebox_entitlements` | Read own | — | Role-checked RPCs |
| `carebox_orders` (via owner view) | Read own | — | Role-checked RPCs with masking |
| `carebox_order_items` (via view) | Read own (no cost columns) | — | RPCs |
| `carebox_delivery_events` (via view) | Read own user-safe events | — | RPCs |
| Catalogue (public views) | Read active and verified | Read active and verified | RPC writes |
| Inventory, suppliers, staff roles, audit log | — | — | RPCs only |

Rules carried over from the existing codebase:

- RLS is enabled on every table, and tables that need no client access have zero policies (as `admin_roles`).
- Every RPC is `security definer`, with a pinned `search_path`, revoked from `public` and `anon`, granted to `authenticated` only when callable by users, and the role is checked first (0021 lesson).
- Column-level grants are used for editable user columns (0027a pattern).
- No service-role key in any client (web or mobile).

---

## 4. Role-based access (summary)

The full matrix is in doc 04 §2.2. Key points:

- The existing `admin` role does **not** automatically see raw preferences. It assigns roles and sees masked data.
- `carebox_privacy` is the only role that can read raw preferences. Each read requires a reason (e.g. a support case reference) and is written to `carebox_audit_log` **before** data is returned.
- Segregation of duties: the person requesting a replacement cannot approve it; goodwill entitlements need an admin with a reason.
- Role grants are logged. A quarterly access review is recommended.

---

## 5. Notice and consent

Preference screen notice (draft, for legal review):

> "Your CareBox answers are optional. We use them only to choose what goes in your box. We don't use your cycle or health tracking to decide, and we never use these answers for advertising. You can change or delete them at any time in CareBox preferences."

Address notice (draft):

> "We use your address and phone number only to deliver your CareBox. Our delivery partner receives your name, phone number and address for this purpose."

Review items:

- DPDP Act 2023 and the DPDP Rules: notice content, consent or legitimate-use basis for order fulfilment, withdrawal, grievance redressal, data-processor contracts with couriers and warehouses.
- **Age:** CareBox should be offered to adults only, unless legal advice on verifiable parental consent for children's data says otherwise. The app collects `age_range` today; how it maps to eligibility needs review.

---

## 6. Third parties

| Party | Data shared | Safeguard |
|---|---|---|
| Delivery partner(s) | Recipient name, phone, address, package weight, order ref | Data-processing agreement; label shows **no** product description indicating menstrual products |
| Payment provider (Razorpay, when resumed) | As in held payment design; amount and order ref | Existing server-side verification pattern |
| Warehouse / 3PL (if used later) | Pick lists (SKUs), address labels | Agreement; no preference data |
| Suppliers | None about users | — |

---

## 7. Retention

| Record | Proposed retention | Basis / review |
|---|---|---|
| Preferences | Until the user deletes them or the account is deleted | Minimisation |
| Saved addresses | Until the user deletes them or the account is deleted | Minimisation |
| Orders, order items, invoices, tax data | Statutory period for accounting and tax records, **to be confirmed by a chartered accountant** (GST and Companies Act record-keeping) | Legal obligation |
| Address snapshot on orders | Redact after the delivery-dispute window (proposal: 180 days after the final status), unless needed for an open dispute; keep pincode region if approved | Minimisation vs. dispute handling |
| Personal note card | Redact after delivery + dispute window | Minimisation |
| Delivery events | With order | Audit |
| Inventory and supplier records | Statutory period | Legal obligation |
| Audit log | Proposal 3 years | Security accountability |

**Account deletion:** addresses and preferences are deleted; orders and entitlements are pseudonymised (doc 05 §5). FKs from business records to `auth.users` use `on delete set null`, so deletion is never blocked. This avoids repeating SUB-3.

---

## 8. Threat model (summary)

| Threat | Example | Mitigation |
|---|---|---|
| Spoofing | Forged webhook issues entitlements | Signature verification; idempotent issuance |
| Tampering | Client changes price or status | No client writes; server-computed totals |
| Repudiation | Staff denies changing an order | Append-only events with actor and role |
| Information disclosure | Packer learns a user's dietary or menstrual profile | SKU-only pick lists; preferences owner-only; small-cell suppression in analytics |
| Information disclosure | Courier label reveals contents | Neutral labels and outer carton |
| Denial of service | Mass claim attempts | Rate limits on `carebox_claim`; idempotency |
| Elevation of privilege | Admin grants self the privacy role silently | Role grants audited; access review; optionally two-person rule for the privacy role |
| Insecure direct object reference | Guessing order refs | Random refs; RLS owner checks on every read |

---

## 9. Security testing required before launch

- pgTAP or SQL tests for every RLS policy (owner can, other user cannot, `anon` cannot), mirroring the existing held-migration `.test.ts` style.
- RPC tests: role checks, state-machine rejections, idempotent claim, duplicate webhook, negative-stock prevention, snapshot immutability.
- Account-deletion test with CareBox data present (deletion completes; orders pseudonymised).
- Penetration test of claim and add-on payment endpoints.
- Privacy review sign-off of copy and data flows.
