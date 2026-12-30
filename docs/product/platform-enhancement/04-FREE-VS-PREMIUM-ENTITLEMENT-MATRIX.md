# 04 — Free vs Premium Entitlement Matrix

**Status:** Proposed. Nothing is gated today (payments paused, subscription schema held).

## 1. Categories

- **FREE**: everyday wellness tools, education, safety, data control.
- **PREMIUM**: advanced insights, detailed reports, personalisation, enhanced tracking.
- **OPTIONAL ADD-ON**: separately priced: SIRILA CareBox (CareBox D1: paid add-on for active subscribers in the pilot), future physical products or services.

## 2. Matrix

Column meanings:
- **Restriction**: what a free user cannot do.
- **Upgrade experience**: what a free user sees instead.
- **Portability**: whether the user's data stays exportable.

| Feature | Free | Premium | Add-on | Restriction | Upgrade experience | Portability | Dependencies |
|---|---|---|---|---|---|---|---|
| Daily check-in (mood, energy, wellbeing) | ✓ | ✓ | — | None | — | CSV | Existing |
| Period logging, calendar, history | ✓ | ✓ | — | None | — | CSV | Calendar view (new UI) |
| Next-period estimate | ✓ | ✓ | — | None | — | Derived | Existing |
| Cycle variability and long-term patterns | Preview | ✓ | — | Full view | Card: what it shows, how much data is needed | Raw data always exportable | Entitlements (PB1) |
| Symptom logging | ✓ | ✓ | — | None | — | CSV | Existing |
| Symptom-by-cycle comparison | Preview | ✓ | — | Full view | Preview card | Raw data exportable | PB1 |
| Steps, distance, active minutes (today and 7-day) | ✓ | ✓ | — | None | — | CSV/JSON | Doc 05/06 (PB3) |
| Activity trends (14+ days), consistency, goal suggestions | Preview | ✓ | — | Full view | Preview card | Raw data exportable | PB1, PB3 |
| Water tracker and daily total | ✓ | ✓ | — | None | — | CSV | New table |
| Hydration trends | Preview | ✓ | — | Trend view | Preview card | Raw exportable | PB1 |
| Sleep log and 7-day view | ✓ | ✓ | — | None | — | CSV | Existing |
| Sleep consistency and reports | Preview | ✓ | — | Full view | Preview card | Raw exportable | PB1 |
| Nutrition log | ✓ | ✓ | — | None | — | CSV | Existing |
| Nutrition goals, weekly summary | — | ✓ | — | Feature | Explain value | Raw exportable | PB1 |
| Stress & recovery log | ✓ | ✓ | — | None | — | CSV | Existing |
| Basic breathing exercise | ✓ | ✓ | — | None | — | — | New (client-only) |
| Extended relaxation library, stress trends | — | ✓ | — | Feature | Explain value | Raw exportable | PB1, content |
| PCOS/PCOD log | ✓ | ✓ | — | None | — | CSV | Existing |
| PCOS trends, appointment report | Preview | ✓ | — | Full view | Preview card | Raw exportable | PB1 |
| Fertility log | ✓ | ✓ | — | None | — | **Fix export (PB5)** | Existing |
| Pregnancy tools | ✓ | ✓ | — | None | — | **Fix export (PB5)** | Existing |
| Pregnancy appointment-prep report | — | ✓ | — | Feature | Explain value | Raw exportable | PB1 |
| Journal | ✓ | ✓ | — | None | — | CSV | Existing |
| Goals and progress | ✓ | ✓ | — | None | — | CSV | Existing |
| Custom goal schedules and advanced reminders | — | ✓ | — | Feature | Explain value | — | PB1, PB2 |
| Basic reminders | ✓ | ✓ | — | None | — | CSV (prefs) | PB2 |
| Rule-based weekly summary | ✓ | ✓ | — | None | — | — | Existing |
| Monthly, long-range insights and comparisons | Preview | ✓ | — | Full view | Preview card | Raw exportable | PB1 |
| Basic report (date range, timeline) | ✓ | ✓ | — | None | — | CSV | Existing |
| Detailed and printable reports | — | ✓ | — | Feature | Sample report preview | — | PB1 |
| Dashboard personalisation (widgets) | Show/hide | Reorder, custom widgets | — | Custom widgets | Explain value | — | New settings |
| Knowledge Hub, glossary, safety content | ✓ | ✓ | — | **Never gated** | — | — | PB4 |
| Data export (CSV, JSON) | ✓ | ✓ | — | **Never gated** | — | — | PB5 |
| Data deletion, account deletion | ✓ | ✓ | — | **Never gated** | — | — | Existing |
| Integration consent controls (connect, disconnect, delete synced data) | ✓ | ✓ | — | **Never gated** | — | — | Doc 06 |
| Privacy, account, theme settings | ✓ | ✓ | — | **Never gated** | — | — | Existing |
| SIRILA CareBox | — | Eligible to buy | ✓ | Requires active subscription (D1) | CareBox landing | Order history exportable | CareBox docs, payments |
| Future products or services | — | — | ✓ | Separately priced | — | — | Not designed |
| AI chat, Visual Insight, Interaction Intelligence | Not offered | Not offered | — | Held or disabled | Nothing shown | — | Separate approval |

"Preview" means a short card describing the insight and showing how much data the user has. It must not show blurred fake charts or invented numbers.

## 3. Central entitlement architecture (proposed)

The goal is one place that answers "can this user use feature X right now?", rather than checks scattered across pages.

### Layer 1 — global availability (Existing)

`featureAvailability.ts`: "Is this capability launched at all?" (e.g. `payments: 'paused'`). Unchanged.

### Layer 2 — plan entitlements (Held schema, extended)

Server-side source of truth: `feature_catalog` and `plan_entitlements` from held `0043`, restored through the subscription restoration plan (CareBox doc 06, Option B). Proposed feature keys:

| Key | Plans |
|---|---|
| `core_tracking`, `basic_insights`, `basic_personalization` | free, premium (existing keys) |
| `advanced_insights` | premium. The label "Advanced AI insights" must change, since no AI is involved. It is seeded by held migration `0044` and a drift test keeps `entitlements.ts` equal to that seed, so the relabel has to be made in the restoration migration and `entitlements.ts` together (not doable in P0 without editing a migration). |
| `advanced_reports` | premium (existing key) |
| `personalized_insights` | premium (existing key) |
| `advanced_activity`, `advanced_sleep`, `advanced_cycle`, `advanced_nutrition`, `advanced_stress`, `pcos_reports` | premium (new) |
| `dashboard_custom_widgets`, `advanced_reminders` | premium (new) |
| `carebox_purchase` | premium (eligibility to buy the add-on) |

**Never in the catalogue** (so they can never be gated by mistake): export, deletion, privacy, consent, education, safety, logging of any tracker.

### Layer 3 — one client hook and one component

- `useEntitlement(key)` returns `{ allowed, reason: 'plan' | 'unavailable' | 'loading' }`. It composes Layer 1 and Layer 2.
- `<Entitled feature="advanced_cycle" preview={<CyclePatternsPreview/>}>…</Entitled>`.
- **Pages never compare plan IDs.** A lint rule or test fails if `planId === 'premium'` appears outside the entitlement module.

### Server enforcement

Client checks are for presentation only. Any premium computation done on the server (e.g. report generation) checks the entitlement in the RPC or Edge Function. Raw own-row data stays readable by RLS regardless of plan, because users always own their data.

## 4. Downgrade and expiry rules

1. Nothing is deleted on downgrade, expiry, payment failure or cancellation.
2. All tracking history stays visible in the free trackers and stays exportable.
3. Premium views switch to their preview card. Previously generated reports the user downloaded remain theirs.
4. Custom dashboard layouts fall back to the default order, but the saved layout is kept and restored if they re-subscribe.
5. Advanced reminder schedules pause; basic reminders continue.
6. CareBox: orders already placed are fulfilled and stay in order history. New purchases need an active subscription (D1).

## 5. Badge and copy rules

- A "Premium" badge appears only on a feature that is actually premium and is not yet entitled.
- No badge on anything in the never-gated list.
- No "Unlock your health" or fear-based copy. Upgrade copy says what the feature shows and how much data is needed.
- No fake scarcity or countdowns.
