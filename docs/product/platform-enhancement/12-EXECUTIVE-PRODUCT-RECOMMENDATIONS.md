# 12 — Executive Product Recommendations

**Status:** Proposed for owner review. Nothing in this folder is implemented.

## The situation in one paragraph

SIRILA already has a wide set of trackers (cycle, PCOS, fertility, pregnancy, symptoms, sleep, nutrition, stress, journal, goals) with sound privacy foundations: own-row RLS, no admin access to wellness entries, deletion of all data. Its weaknesses are about **daily usefulness and honesty**:

- No activity or step data.
- Reminders that are saved but never sent.
- A dashboard that points elsewhere instead of summarising today.
- Thin educational content.
- Incomplete export (fertility, pregnancy).
- "Intelligence" names on pages that are manual logs with rules.

Premium plans and CareBox both depend on the held subscription schema and on payments, which remain paused.

## Recommendations

1. **Make the free tier excellent first (P0–P1).** Fix export, naming and shared page states; add steps, water and a daily dashboard; deliver reminders. None of this needs payments.
2. **Treat device sync as the flagship free feature,** through Apple Health and Health Connect only, with daily totals, explicit consent and no third-party processors. Start the mobile spike early, because it carries the longest timeline risk.
3. **Define premium as depth, never access.** Long-range patterns, comparisons, detailed reports and personalisation. Logging, history, export, deletion, safety and education are never gated (doc 04).
4. **Build entitlements once, centrally,** on the restored `feature_catalog` / `plan_entitlements`, behind one `useEntitlement` hook. Ship premium only when subscriptions and payments are restored and approved.
5. **Keep CareBox optional,** as already decided (D1: paid add-on for active subscribers in the pilot, hybrid later; D2: no gifting in the pilot; D3: Wellness box always offered). CareBox appears on the dashboard only for eligible members, and only when its flag is on.
6. **Keep everything rule-based and explained.** No AI labels until AI is separately approved. Every number shows its source; missing data shows as unavailable.
7. **Defer high-risk features** (caregiver sharing, document storage, direct wearable APIs) until each has a dedicated safety and privacy design.
8. **Get professional review** (privacy law including India's DPDP Act, app-store health policies, clinical wording) before P1 reaches app stores.

## User journey

```mermaid
flowchart LR
  R[Registration] --> F["Free experience<br/>check-in, cycle, steps, water"]
  F --> D["Daily engagement<br/>dashboard, reminders, streaks"]
  D --> V["Personalised value<br/>weekly summary, goals"]
  V --> PD["Premium discovery<br/>preview cards with real data counts"]
  PD --> S[Subscription]
  S --> C["CareBox eligibility<br/>(optional add-on, D1)"]
  S --> RN[Renewal]
  C --> RN
  PD -. "stays free, keeps all data" .-> D
```

## Business levers (to measure, not assume)

| Lever | Approach | Guardrail |
|---|---|---|
| Free acquisition | Useful free trackers, device sync, education | No paid gating of safety content |
| Daily engagement | Dashboard, reminders, streaks, checklist | No guilt or dark patterns |
| Premium conversion | Preview cards that show how much of the user's own data an insight would use | No fake charts, scarcity or blurred invented data |
| Retention | Monthly reports, appointment prep, personalisation | Downgrade deletes nothing |
| CareBox adoption | Offered to active subscribers (pilot) | Optional; prices and suppliers not yet defined (CareBox B7) |
| Challenges | Personal, private challenges | No public leaderboards |
| Education | Reviewed articles linked from trackers | Medical review before publishing |

No prices, conversion rates or revenue figures are given. There is no data yet to support them (consistent with CareBox doc 08).

## Decisions requested from the owner

| # | Decision | Needed for |
|---|---|---|
| O1 | Approve P0 scope (export fix, renames, shared states, reminder notice) | **Approved 30 Dec 2026** |
| O2 | Hide "SIRILA Intelligence" nav while AI is unavailable? | **Approved 30 Dec 2026: hidden** |
| O3 | Approve the mobile health-integration spike, including evaluating (not yet installing) health and notification packages and moving to an Expo development build | P1 |
| O4 | Approve new migrations for activity, movement goals and hydration, and agree their numbering against held `0028–0054` | P1 |
| O5 | Name a content author and medical reviewer for the Knowledge Hub | P0–P1 |
| O6 | Confirm the premium feature set in doc 03 and the never-gated list in doc 04 | P2 |
| O7 | Commission legal and privacy review (doc 10 §5) | P1 store release |

Nothing will be implemented until these are approved.
