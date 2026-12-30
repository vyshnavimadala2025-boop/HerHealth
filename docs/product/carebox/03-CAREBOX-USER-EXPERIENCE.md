# SIRILA CareBox — User Experience

**Status:** Proposed design. No routes, components or pages exist yet. The route names below are proposals.

---

## 1. Principles

1. **Respect first.** Every personal question is optional, explained, and skippable. A box never requires health disclosure.
2. **Honest states.** Unknown means unknown. There are no fake prices, tracking or dates. Paused means paused.
3. **Calm commerce.** No urgency tricks, countdowns or "only 2 left" messages.
4. **One clear next step** on every screen.
5. **Server is the source of truth** for eligibility, price and status. The UI only displays it.
6. **Accessible by default:** WCAG 2.2 AA, keyboard-complete, reduced motion, real text.

---

## 2. Information architecture (proposed routes)

| Route | Screen | Access |
|---|---|---|
| `/carebox` | Landing | Public |
| `/carebox/packages/:slug` | Package details | Public |
| `/carebox/preferences` | Preference selection | Signed in |
| `/carebox/benefit` | Subscription entitlement | Signed in |
| `/carebox/claim/:entitlementId` | Claim review and confirm | Signed in, server-verified entitlement |
| `/carebox/orders/:orderRef` | Order tracking | Signed in, own order |
| `/carebox/history` | CareBox history | Signed in |

Navigation (proposed):

- Public navbar → Lifestyle menu: "CareBox".
- Signed-in: Profile → "CareBox" section; Dashboard tile, shown only when an entitlement exists.

**Gating while payments are paused.** The landing and package pages can be shown as a "coming soon" preview **only** if the owner approves. Otherwise all `/carebox*` routes stay hidden behind a new feature flag (proposed `carebox: 'disabled'`) added to `featureAvailability.ts`, following the existing states. Claim and benefit screens must never render while subscriptions are unavailable.

```mermaid
flowchart TD
  L["/carebox landing"] --> P["/carebox/packages/:slug"]
  P -->|signed out| S["Sign in / sign up"]
  P -->|signed in| B["/carebox/benefit"]
  B -->|no entitlement| E["Eligibility explainer<br/>(plans page when payments resume)"]
  B -->|entitlement available| PR["/carebox/preferences"]
  PR --> C["/carebox/claim/:id<br/>review + confirm"]
  C --> O["/carebox/orders/:ref"]
  O --> H["/carebox/history"]
```

---

## 3. Screens

### 3.1 CareBox landing (`/carebox`)

**Purpose:** introduce CareBox with warmth and clarity.

Layout, top to bottom:

1. **Hero** on the hero panel: "SIRILA CareBox" (Fraunces), tagline, real box photograph (or the `WomanLineArt botanical-flow` illustration until photography exists), primary CTA.
2. **What's inside:** sample contents, labelled "Sample contents — final items may vary".
3. **Packages:** four cards (Mini, Comfort, Signature, Wellness) with tier accent, three highlights each, "View details".
4. **Benefits:** curated essentials · your preferences · discreet delivery · sealed, batch-tracked products.
5. **Eligibility:** "CareBox is available with eligible SIRILA plans." While payments are paused: "CareBox isn't available yet. We'll let you know when it is."
6. **Trust and privacy:** "We never use your cycle data to choose products. Every preference is optional."
7. **FAQ:** delivery areas (only once defined), what's excluded (no medicines or supplements), returns policy link (once written).

**CTA logic:**

| State | Primary CTA |
|---|---|
| Feature not launched | None (or "Notify me" only if a consented notification mechanism is approved) |
| Signed out | "Sign in to check eligibility" |
| Signed in, no entitlement | "See eligible plans" (only when payments are enabled) |
| Signed in, entitlement available | "Claim your CareBox" |

### 3.2 Package details (`/carebox/packages/:slug`)

- Photograph gallery: real photos, alt text, AVIF/WebP, explicit dimensions, no autoplay.
- Contents table: item, quantity, short description, "personalisable" badge.
- Personalisation: what can be chosen. Links to preferences.
- Eligibility panel: which plans include it, or "available as an add-on" when that model is approved.
- **Pricing:** shown only if `price_verified_at` is set server-side. Otherwise: "Pricing will appear here once it's confirmed."
- Safety and product facts: storage, allergens (food) and manufacturer safety notes, exactly as stored.
- Exclusions note: "CareBox never includes medicines, supplements or treatments."

### 3.3 Preference selection (`/carebox/preferences`)

A short stepper (5 steps) with a progress indicator. Every step has "Skip" and "Prefer not to say". It autosaves only on explicit "Save".

| Step | Question | Options | Notes |
|---|---|---|---|
| 1. Box type | "Would you like menstrual care products in your box?" | Yes · No, a wellness box please · Decide later | "No" selects the Wellness package; steps 2–3 are skipped. |
| 2. Menstrual products | Product type | Pads · Panty liners · Both | Optional. |
| | Pad size | Regular · Large · Extra-large | Optional. |
| | Pack type | Day · Night · Mixed | Optional. |
| 3. Treats | Chocolate preference | Milk · Dark · No chocolate | Optional. |
| | Food exclusions | Nuts · Peanuts · Dairy · Gluten · Soy · Egg · Other (free text, short) | Labelled as "exclusions", **not** "medical conditions". Free text is length-limited and visible only to the privacy role. |
| 4. Personal care | Exclusions | Fragrance · Alcohol-based · Other | Optional. |
| 5. Package and delivery | Preferred package | Mini · Comfort · Signature · Wellness | Limited to what the entitlement covers. |
| | Delivery address | Saved address or new | Required only at claim time. |
| | Personal note | Text, Signature only | Optional; length limit; printed on a card in the member's own box (no gifting in the pilot, doc 01 §10.1 D2). |

**Copy at the top:** "Every question is optional. We use your answers only to pack your box. We never use your cycle data to choose products, and never use these answers for advertising."

**Edit and delete:** "Delete my CareBox preferences" button with confirmation. Deleting does not affect orders already created, which hold their own snapshot.

**Dietary allergy disclaimer:** "We avoid items you exclude, but packaged foods may be produced in facilities that handle allergens. Check each label before eating." Wording to be confirmed by regulatory review.

### 3.4 Subscription entitlement (`/carebox/benefit`)

| State | Display |
|---|---|
| Not eligible | "Your current plan doesn't include CareBox." Plus an explainer. No upsell while payments are paused. |
| Eligible, entitlement **available** | Benefit card: package, period ("For your plan period starting <date>"), "Claim by <date>" **only if** a claim window exists server-side. CTA: "Claim your CareBox". |
| Claimed | "Claimed on <date>." Link to the order. |
| Order in progress | Status timeline (see 3.5). |
| Expired / not claimed | "This benefit was not claimed before <date>." Only if a claim window is defined. |
| Cancelled / refunded | Plain explanation; support link. |
| Error / cannot verify | "We couldn't check your CareBox benefit right now. Please try again." Fails closed: no claim button. |

### 3.5 Order tracking (`/carebox/orders/:orderRef`)

- Order reference (human-friendly, e.g. `CB-` + random code; never sequential), order date.
- **Status timeline** from recorded delivery events only:

  `Order created → Processing → Dispatched → Delivered`

  Exception states (Failed, Returned, Replacement required, Cancelled, Refunded) show as a calm notice with a next step.
- Dispatch details: courier name and tracking reference **only if entered by fulfilment**. Otherwise: "Tracking details will appear here once your box is dispatched."
- No estimated delivery date unless the courier supplied one, labelled "Courier estimate".
- Delivery address (snapshot; masked phone `••••••1234`).
- Items list (snapshot), **without** preference labels.
- Support: "Need help with this order?" opens the support channel with the order reference prefilled.

### 3.6 CareBox history (`/carebox/history`)

- Reverse-chronological list: order ref, date, package, final status.
- Empty state: `WomanLineArt gentle-empty` + "Your CareBox history will appear here."
- Filtering is not needed at launch.

### 3.7 Claim review (`/carebox/claim/:entitlementId`)

1. Package and items (resolved server-side from preferences into SKUs).
2. Address confirmation.
3. Price summary, only for paid add-ons and only server-computed.
4. "Confirm claim". The server re-verifies the entitlement, creates the order atomically and returns the order reference. A double-click or retry is safe because of an idempotency key.

---

## 4. States, errors and edge cases

| Situation | Behaviour |
|---|---|
| Item out of stock at claim | Server substitutes **only** within allowed substitutes for that slot. Otherwise the claim is blocked with "One item in this box is unavailable right now. We'll let you know when you can claim." No silent downgrade. |
| Address outside service area | "We don't deliver to this PIN code yet." Claim blocked; entitlement remains available. |
| Subscription cancelled after claim | Doc 06 §5: order continues or is cancelled according to policy; the user sees the outcome plainly. |
| Duplicate claim attempt (two tabs) | Second request returns the existing order. |
| Network failure on confirm | Retry with the same idempotency key; UI shows "Checking your order…". |

---

## 5. Accessibility and inclusion

- Stepper is keyboard-navigable; each step is a `<fieldset>` with a `<legend>`.
- Radio groups use real inputs; "Prefer not to say" is always the last option.
- Status timeline is an ordered list with text states. Colour is never the only signal.
- Images have meaningful alt text; decorative line art is `aria-hidden`.
- Reduced motion: no lid animation, instant transitions.
- Inclusive language: "menstrual care", not gendered assumptions beyond SIRILA's audience; the Wellness box for anyone who prefers it.
- Plain-language reading level for all copy.

---

## 6. Mobile app

Proposal: phase 1 is **read-only** in the mobile app (benefit status and order tracking), with claim and preferences on the web. Reason: the mobile app has no commerce surface and no shared package (doc 01 §2.3). Full parity after the web flow is validated in the pilot.
