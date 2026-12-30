# SIRILA CareBox — Fulfilment and Operations

**Status:** Proposed operating standards. Regulatory references identify **areas for professional review**. They are not statements of compliance, and the applicability and current versions of each instrument must be confirmed.

---

## 1. Supplier acceptance criteria

A supplier may be onboarded only when all of the following are on file in `carebox_suppliers.documents`:

1. **Identity and tax registration:** legal entity details; GSTIN where applicable.
2. **Authorisation to sell:** manufacturer, authorised distributor or brand-authorised seller. No grey-market stock.
3. **Product documentation per SKU:** specification sheet; certifications or test reports relevant to the product type (for example, the applicable BIS standard for sanitary napkins; FSSAI licence number of the manufacturer or packer for food).
4. **Batch traceability:** supplier provides lot and expiry on invoices or packing lists.
5. **Recall cooperation:** written contact and process for recalls.
6. **Quality history:** sample evaluation passed (§2.2); periodic re-evaluation scheduled.

---

## 2. Product acceptance criteria

### 2.1 Category rules

| Category | Accept only if | Never accept |
|---|---|---|
| Menstrual care | Original sealed retail packaging; batch and expiry (where printed); manufacturer details; applicable standard evidence | Unbranded or loose products; products with medical or therapeutic claims |
| Hygiene (disposal bags, tissues) | Sealed; labelled | Unlabelled |
| Personal care | Sealed; full ingredient list; manufacturer details; within shelf life; no drug claims | "Treatment" products, intimate washes or treatments, medicated products |
| Comfort accessories (hot water bag, heat pack) | Manufacturer safety instructions included; materials declared | Products without safety instructions |
| Food | Individually sealed; FSSAI-licensed manufacturer; allergen and veg/non-veg declarations on pack; enough remaining shelf life at delivery (see §8) | Homemade or repacked food; items marketed as relieving menstrual symptoms |
| Stationery and merchandise | Quality sample approved | — |
| **Always excluded** | — | Medicines, supplements, herbal or hormonal products, anything requiring a prescription, anything making therapeutic claims |

### 2.2 Inbound quality control (per receipt)

| Check | Pass condition | Record |
|---|---|---|
| Quantity vs. invoice | Match | Receipt movement |
| Packaging integrity | Seals intact, no damage, no tampering | Pass/fail per carton |
| Labelling | MRP, net quantity, manufacturer, batch, dates present | Pass/fail |
| Expiry | Remaining shelf life ≥ policy minimum | Lot expiry |
| Storage on arrival | Temperature-sensitive items (chocolate) not heat-damaged | Pass/fail |
| Sample inspection | Random sample per lot matches specification | Inspector, date |

Failed lots → `quarantined`, then a supplier return or write-off with a reason.

---

## 3. Storage

- Clean, dry, pest-controlled area; products off the floor; food stored separately from personal care.
- Temperature-sensitive food (chocolate): storage and dispatch temperature policy; seasonal dispatch rules (e.g. omit or substitute chocolate in hot months, with an honest note to the user).
- **FEFO** picking from `carebox_inventory_lots` (`expiry_date` order).
- Weekly expiry review; alerts in admin (doc 04 §3.5).

---

## 4. Packing standard operating procedure

1. **Hygiene:** clean packing surface, hand hygiene, gloves for food handling, no eating or drinking at the station.
2. **Pick by packing slip:** SKUs and lots (FEFO), scanned or ticked. Slips show **no preference labels**.
3. **Assembly order:** base tissue → care products → comfort items → treats (sealed) → journal → affirmation card on top → personal note card (Signature only, if any).
4. **Inspection:** second check of SKU, quantities and seal integrity on each item; photo of the packed box (optional, kept for the dispute window).
5. **Seal:** tamper-evident seal on the inner box; plain outer carton with a neutral label (**no** wording about menstrual products).
6. **Dispatch:** label printed from the order's address snapshot; courier pickup scan; tracking reference entered → `Dispatched`.

---

## 5. Delivery partner accountability

| Requirement | How it is checked |
|---|---|
| Serviceable pincode list | Loaded into the serviceability check used at claim |
| Proof of delivery (POD) | Required to mark `Delivered` from courier data |
| Failure reasons | Standard codes mapped to the `Failed` reason |
| Damage and loss claims | Contractual liability; claims tracked per partner |
| Data handling | Data-processing agreement; use of address only for delivery (doc 07 §6) |
| Performance | Failure rate, RTO rate and transit time per partner (admin analytics) |

No delivery date is shown to users unless the courier provides one ("Courier estimate").

---

## 6. Product recall process

1. **Trigger:** supplier or regulator notice, or an internal quality finding.
2. **Contain (same day):** mark affected lots `recalled`; block reservations; quarantine on-hand stock.
3. **Trace:** list orders containing the lot (`carebox_order_items.lot_id`).
4. **Notify:** affected users through in-app notice or email, in plain language, with the action to take. Notify the supplier or regulator as required.
5. **Remedy:** replacement orders (`order_kind='replacement'`) or refunds per policy.
6. **Close:** document root cause; supplier corrective action; record in the audit log.

---

## 7. Customer support

| Topic | Process |
|---|---|
| Where is my box? | Support sees status and events; shares tracking only if recorded |
| Damaged, wrong or missing item | Photo evidence requested; replacement request → approval (doc 06 §4.3) |
| Allergy concern | Advise not to consume; offer replacement without the item; never give medical advice |
| Preference change | Self-service in preferences; affects future orders only |
| Delete my data | Self-service (preferences, addresses) or account deletion |
| Complaints and grievances | Grievance contact per consumer-protection e-commerce rules (review) |

Response-time commitments are **to be decided**. Do not publish them before staffing is confirmed.

**Returns policy (draft principle, for legal review):** hygiene and food items cannot be returned once delivered, except when they are damaged, defective, expired, wrong or recalled. In those cases a replacement or refund is offered.

---

## 8. Regulatory matters requiring professional review (India)

| Area | Instruments to review (verify applicability and current version) | Questions |
|---|---|---|
| E-commerce consumer protection | Consumer Protection Act, 2019; Consumer Protection (E-Commerce) Rules, 2020 | Seller information display, grievance officer, return/refund/cancellation disclosures, country of origin, total price display |
| Packaged commodities labelling | Legal Metrology Act, 2009; Legal Metrology (Packaged Commodities) Rules, 2011 | Labelling of a **combination or gift pack** of multiple products; MRP declaration for the box; online listing declarations |
| Food | Food Safety and Standards Act, 2006; FSS (Licensing & Registration) Regulations; FSS (Labelling & Display) Regulations; FSSAI e-commerce directions | Does SIRILA need FSSAI registration or a licence to sell or handle packaged food? Minimum remaining shelf life at delivery; storage and transport conditions |
| Sanitary products | Applicable BIS standard for sanitary napkins (e.g. IS 5405) | Supplier evidence required; claims allowed |
| Cosmetics / personal care | Drugs and Cosmetics Act, 1940 and Cosmetics Rules, 2020 | Labelling; avoid drug claims; imported products' registration |
| Waste and packaging | Solid Waste Management Rules, 2016 (sanitary waste wrapping); Plastic Waste Management Rules (EPR for brand owners or importers) | Disposal-bag messaging; packaging EPR obligations |
| Tax | CGST/SGST Acts | Item-level GST; mixed vs. composite supply for the box; invoicing; record retention |
| Data protection | Digital Personal Data Protection Act, 2023 and Rules | Notice, consent or legitimate use, processor contracts, retention, children's data, grievance redressal |
| Advertising | ASCI code; consumer-protection rules on misleading advertisements | Copy review: no health claims; "eco-friendly" only with evidence |

Recommended advisers: a food-regulatory consultant, a Legal Metrology/consumer-law adviser, a chartered accountant (GST), and a data-protection counsel. Their sign-off is an **exit criterion for the pilot** (doc 10).
