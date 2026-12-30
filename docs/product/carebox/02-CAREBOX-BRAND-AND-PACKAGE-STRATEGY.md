# SIRILA CareBox — Brand and Package Strategy

**Status:** Proposal. The package contents are **suggested**, not inventory commitments. No supplier, brand, cost, price or stock figure in this document is real. Every such field is marked **TBD**.

---

## 1. Positioning

**Product:** SIRILA CareBox
**Tagline:** A Little Care, Delivered to You.

**Positioning statement.** For SIRILA subscribers who want everyday care to feel considered, CareBox is a thoughtfully curated collection of menstrual care, comfort, personal care and small wellness essentials, chosen with your preferences and delivered with discretion. It is not a discount bundle and not a treatment.

**What it is:** a considered, gift-worthy package of care essentials.
**What it is not:** a pharmacy, a supplement subscription, a treatment for symptoms, or a bargain bin.

### Brand qualities and how each shows up

| Quality | In practice |
|---|---|
| Premium | Restraint: fewer, better items; generous white space; tactile packaging. No "% off" bursts or countdown timers. |
| Trustworthy | Sealed original products, visible batch and expiry, honest copy, no invented claims. |
| Warm | Handwritten-style affirmation card, warm palette, calm language. |
| Feminine, not childish | Plum, blush and lotus-gold tones. No cartoon icons or glitter. Mature editorial typography. |
| Healthcare-conscious | Clear product facts and safety notes. Never "relieves cramps" or "balances hormones". |
| Modern | Clean grids, real product photography, subtle motion. |
| Personal | Preference-led contents and an optional personal note card (in the member's own box), without asking for health details. |
| Gift-worthy | Unboxing order, tissue wrap, card placement. Outer packaging and labelling wording awaits the regulatory and tax-invoice review (doc 09 §8); no discretion promise until then. |

---

## 2. Visual identity

The visual identity reuses the **existing** SIRILA design system (redesign branch). No new palette is introduced.

| Element | Source (existing) | CareBox use |
|---|---|---|
| Primary | `--primary`, deep plum | Headings, primary CTA. |
| Warm accents | `--blush`, `--peach`, `--attention` | Package tier accents (Mini = blush, Comfort = peach, Signature = lotus gold). |
| Gold | `--lotus-gold-1/2/3` (brushed gold gradient) | Signature tier foil, premium details, "CareBox" wordmark accent. |
| Sage | `--support` / `--support-foreground` (logo ink) | Trust and safety notes, the "Wellness" (non-menstrual) package. |
| Surfaces | `--background`, `--card`, `--glass`, hero panel | Landing hero on the hero panel. Package cards on `--card`. |
| Typography | Fraunces (display), Inter (UI) | "SIRILA CareBox" in Fraunces. Product facts in Inter with tabular numerals. |
| Logo | `<SirilaLogo />` butterfly-woman mark | Box lid, card and landing hero. |
| Line art | `WomanLineArt` (`gentle-empty`, `botanical-flow`) | Empty states and preference steps. |
| Motion | M4 motion tokens; reduced-motion respected | Gentle lid-lift on the hero; no autoplay carousels. |

### Physical packaging guidance (for the packaging designer)

- **Outer carton:** plain, with a small SIRILA mark only. **No text indicating menstrual products** (delivery discretion).
- **Inner box:** plum or cream rigid box, gold-foil CareBox wordmark (Signature), blush sleeve (Mini).
- **Unboxing order:** affirmation card on top → comfort or treat items → care products → disposal bags.
- **Card copy:** affirmations only. No health claims.
- **Materials:** prefer recyclable board and minimal plastic. Claims such as "eco-friendly" are made **only** with supplier certification (doc 09).

---

## 3. Voice and content rules

**Voice:** calm, warm, plain-spoken, adult. Short sentences.

| Do | Don't |
|---|---|
| "A little care, chosen for you." | "Beat period pain!" |
| "A warm heat pack for cosy evenings." | "Heat pack that relieves cramps." |
| "Individually wrapped chocolates — a small treat." | "Chocolate to fix your mood." |
| "Choose what suits you. Every question is optional." | "Tell us about your symptoms." |
| "Pricing will appear once it's confirmed." | Any placeholder price. |
| "We'll show tracking once the courier provides it." | Invented delivery dates. |

**Food:** never framed as a treatment for menstrual symptoms. Show allergen declarations as printed by the manufacturer.

**Heat packs and accessories:** describe comfort and warmth only. Show the manufacturer's safety instructions (e.g. temperature or filling guidance).

---

## 4. Package architecture

Four packages: three tiers plus a non-menstrual alternative. Required by the privacy design: a user never has to accept menstrual products to receive a box.

```mermaid
flowchart LR
  Mini["Mini CareBox<br/>essentials"] --> Comfort["Comfort CareBox<br/>Mini + comfort"]
  Comfort --> Signature["Signature CareBox<br/>Comfort + premium"]
  Wellness["Wellness CareBox<br/>no menstrual products"]
```

### 4.1 SIRILA Mini CareBox (suggested contents)

| Item | Category | Personalisable |
|---|---|---|
| Sanitary pads | Menstrual care | Type, size, day/night/mixed |
| Panty liners | Menstrual care | Include or exclude |
| Individually packed chocolates | Treat (food) | Preference and exclusions; can be removed |
| Disposal bags | Hygiene | — |
| Pocket tissues | Personal care | — |
| SIRILA affirmation card | Brand | — |

### 4.2 SIRILA Comfort CareBox (suggested): everything in Mini, plus

| Item | Category | Personalisable |
|---|---|---|
| Reusable hot water bag **or** heat pack | Comfort accessory | Choice of one |
| Gentle personal care products | Personal care | Exclusions (e.g. fragrance-free) |
| Dry fruits or snack bars | Food | Allergen exclusions; can be removed |
| Wellness journal | Stationery | — |
| Comfort accessory (e.g. socks or eye mask) | Comfort | Size where relevant |

### 4.3 SIRILA Signature CareBox (suggested): everything in Comfort, plus

| Item | Category | Personalisable |
|---|---|---|
| Premium menstrual care products | Menstrual care | Type preference |
| Premium self-care products | Personal care | Exclusions |
| Reusable comfort accessories | Comfort | — |
| Personal note card | Brand | Text (moderated length) |
| SIRILA wellness merchandise | Merchandise | — |

### 4.4 SIRILA Wellness CareBox (non-menstrual alternative, proposed)

Same tier structure, with menstrual items replaced by general wellness items: personal care, comfort accessory, journal, treat and card. It is selectable at every tier. It is the default when a user chooses "I'd prefer no menstrual products".

### 4.5 Excluded from every package

These rules apply to all packages (doc 09 §2):

- medicines;
- supplements, herbal "remedies", hormonal products;
- intimate washes or treatments;
- products with therapeutic claims;
- products without original sealed packaging;
- products without batch or expiry information where it applies.

---

## 5. Product catalogue specification

Every catalogue entry must carry the fields below before it can be added to a package. Fields marked **verified** must be confirmed by a person (catalogue manager, with supplier documents) and time-stamped. The database fields are in doc 05.

| Field | Description | Required | Verified |
|---|---|---|---|
| Product name | Public name | Yes | — |
| Internal SKU | Unique code per variant | Yes | — |
| Category | Menstrual care · Hygiene · Personal care · Comfort accessory · Food · Stationery · Merchandise · Brand insert | Yes | — |
| Description | Factual, no claims | Yes | Copy review |
| Quantity per unit | e.g. "8 pads", "1 bag" | Yes | Yes |
| Variants | Size, absorbency, day/night, flavour, fragrance-free… | If applicable | Yes |
| Brand / manufacturer | As printed on the pack | Yes | Yes |
| Supplier | Purchasing source | Yes | Yes |
| MRP | As printed (Legal Metrology) | Yes | Yes |
| Procurement cost | Per unit, ex-tax and incl. tax | Yes (internal) | Yes |
| Selling price | Only if sold individually; otherwise package price | If applicable | Yes |
| Expiry / best-before | Per batch | If applicable | Yes |
| Batch / lot | Per stock receipt | If applicable | Yes |
| Storage requirements | e.g. cool and dry; chocolate temperature limits | Yes | Yes |
| Allergen declaration | As printed (food) | Food: yes | Yes |
| Safety notes | Manufacturer instructions (heat packs, etc.) | If applicable | Yes |
| Certifications / standards | e.g. relevant BIS standard for sanitary products, FSSAI licence number for food | If applicable | Yes |
| Stock status | Derived from inventory, never typed in | Derived | — |
| Images | Real product photographs; alt text | Yes | — |
| Active | Can be added to new orders | Yes | — |

### Catalogue template (to be filled in by procurement)

| SKU | Name | Category | Qty/unit | Variants | Brand | Supplier | MRP | Cost | Price | Expiry | Storage | Stock | Safety notes |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| TBD | Sanitary pads | Menstrual care | TBD | Regular/Large/XL · Day/Night | TBD | TBD | TBD | TBD | TBD | Per batch | Cool, dry | Derived | Manufacturer usage notes |
| TBD | Panty liners | Menstrual care | TBD | TBD | TBD | TBD | TBD | TBD | TBD | Per batch | Cool, dry | Derived | — |
| TBD | Chocolates (individually wrapped) | Food | TBD | Milk/Dark/None | TBD | TBD | TBD | TBD | TBD | Best-before per batch | Temperature-controlled storage | Derived | Allergens as printed |
| TBD | Disposal bags | Hygiene | TBD | — | TBD | TBD | TBD | TBD | TBD | — | Dry | Derived | — |
| TBD | Pocket tissues | Personal care | TBD | — | TBD | TBD | TBD | TBD | TBD | — | Dry | Derived | — |
| TBD | Affirmation card | Brand insert | 1 | — | SIRILA | Printer TBD | n/a | TBD | n/a | — | Dry | Derived | — |
| TBD | Hot water bag / heat pack | Comfort accessory | 1 | Type | TBD | TBD | TBD | TBD | TBD | — | Dry | Derived | Manufacturer safety instructions |
| TBD | Gentle personal care | Personal care | TBD | Fragrance-free option | TBD | TBD | TBD | TBD | TBD | Per batch | As labelled | Derived | Patch-test note if manufacturer advises |
| TBD | Dry fruits / snack bars | Food | TBD | Nut-free option | TBD | TBD | TBD | TBD | TBD | Best-before per batch | Cool, dry | Derived | Allergens as printed |
| TBD | Wellness journal | Stationery | 1 | — | SIRILA | Printer TBD | TBD | TBD | TBD | — | Dry | Derived | — |

---

## 6. Package positioning summary

| | Mini | Comfort | Signature | Wellness |
|---|---|---|---|---|
| Promise | The essentials, thoughtfully | Essentials plus comfort | Our most generous care | Care without menstrual products |
| Accent token | `--blush` | `--peach` | `--lotus-gold-*` | `--support` |
| Personalisation | Menstrual product type, size | + comfort choice, exclusions | + personal note card | Exclusions, comfort choice |
| Pricing shown | Only when verified | Only when verified | Only when verified | Only when verified |
