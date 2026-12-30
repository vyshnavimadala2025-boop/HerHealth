# 11 — Product Roadmap

**Status:** Proposed. Effort is in **engineer-weeks for one experienced full-stack engineer**, including tests, as a rough planning range rather than a commitment. It excludes design, content writing, medical review and app-store review time, which are listed as dependencies.

Platform blockers (PB1–PB6) are defined in doc 01 §5. CareBox blockers (B1–B8) and stages are in `docs/product/carebox/10-CAREBOX-IMPLEMENTATION-ROADMAP.md`.

## Overview

```mermaid
flowchart LR
  P0["P0 Essential<br/>correctness, export, honesty"] --> P1["P1 High value<br/>activity, water, dashboard,<br/>reminders, device sync"]
  P1 --> P2["P2 Premium<br/>entitlements, advanced insights,<br/>reports, personalisation"]
  P2 --> P3["P3 Expansion<br/>wearables, automation,<br/>CareBox scale"]
  SUB["Subscription restoration<br/>(CareBox doc 06, Option B)"] --> P2
  PAY["Payments approved"] --> P2
  P2 --> CB4["CareBox Stage 4–5"]
```

P0 and P1 need **no payments and no subscription restoration**. They can proceed while payments stay paused.

## P0 — Essential

**Status (30 Dec 2026):** started and mostly done, uncommitted on `ui/sirila-premium-redesign`:
- Export now includes fertility and all pregnancy tables (CSV and JSON; JSON already existed).
- Renames: Sleep Tracker, Lifestyle Overview, Cycle & Mood Patterns (URLs unchanged).
- Insights navigation grouped into This week / Trends / Reports; every page and URL kept. Merging page content is still open.
- Reminder pages say SIRILA can't send reminders of any kind yet.
- Shared `HowThisWorks`, `NotEnoughData`, `ErrorState`; `PageHeader` gains `uses`. Applied to Wellness Score, Cycle Tracker, Sleep Tracker and Lifestyle Overview. Rollout to other pages is still open.
- Knowledge Hub split into Read and Tools with honest descriptions.
- "Premium" wording removed from Insights descriptions (nothing is gated).
- O2 decided: the "SIRILA Intelligence" link is hidden from the member nav, mobile menu and public footer until chat is enabled. The /ai pages stay reachable by URL with their unavailable notice; RQ-05 is unchanged.
- Not done: the `advanced_insights` relabel (blocked by held migration `0044`, see doc 04), and content and review (PB4).

| Item | Effort | Dependencies | Risk |
|---|---|---|---|
| Add fertility and pregnancy tables to CSV export; add JSON export | 1–1.5 wk | None (read-only code) | Low |
| Honest naming: "Sleep", "Lifestyle overview", "Cycle & mood patterns"; insights consolidation to 3 views with redirects | 1.5–2 wk | Owner sign-off on names | Low (route redirects needed) |
| "Reminders can't be sent yet" notice on reminder pages | 0.5 day | None | Low |
| Shared empty/insufficient/loading/error state components and the six-question page header | 1.5–2 wk | Design | Low |
| Relabel `ADVANCED_INSIGHTS` "Advanced AI insights" → "Advanced insights" | 0.5 day | None | Low |
| Decision on hiding the SIRILA Intelligence nav link while unavailable | — | Owner decision (flag behaviour) | Low |
| Knowledge Hub: articles vs tools split; content and review process defined | 1 wk eng + content time | Content author, medical reviewer (PB4) | Medium (content capacity) |
| **P0 total** | **≈ 6–8 wk** | | |

## P1 — High value

**Status (30 Dec 2026):** started, uncommitted. Owner decisions: new tables first drafted, then approved into the repo as 0027c (unapplied); mobile packages approved for install (30 Dec 2026).
- Migration `supabase/migrations/0027c_activity_and_hydration.sql` (moved from draft on owner approval, 30 Dec 2026; not verified or applied) (`activity_daily`, `movement_goals`, `hydration_daily`, own-row RLS, no anon access, added to the shared deletion purge). Not applied or executed anywhere, no number yet.
- Web Activity & Water page (`/activity`), **development builds only** until the draft is applied: today card with goal ring, water counter, 7-day chart with gaps, manual entry, movement goal, streak, "How these numbers work".
- Shipped without new tables: mood calendar (Insights → Trends), cycle calendar with symptom days and the next-period estimate (Cycle Tracker), one-minute guided breathing (Stress & Recovery).
- Mobile: `HealthAdapter` interface, unavailable and fake adapters, foreground sync rules with tests; package comparison in doc 13.
- Still open: applying the migration (then export sections, deletion-category entry, and making `/activity` a normal route); dashboard redesign; notification delivery (needs `expo-notifications` approval); native adapters (need package approval and a development build); mobile parity screens.

| Item | Effort | Dependencies | Risk |
|---|---|---|---|
| Migration: `activity_daily`, `movement_goals`, `hydration_daily` with RLS, deletion, export, tests | 1.5–2 wk | Owner approval of new migrations; must sit after approved set without depending on held migrations | Medium (migration sequencing with held 0028–0054) |
| Web: activity and water trackers, manual entry, 7-day history, goals, streaks | 2–3 wk | Migration | Low |
| Dashboard redesign (doc 07), free widgets, show/hide | 3–4 wk | Activity and water tables; state components | Medium (largest UI change) |
| Mobile spike: health libraries, dev build, 7-day read (doc 06 §8) | 1–1.5 wk | Owner approval to add packages; Apple developer account; test devices | **High** (native build change, compatibility) |
| Mobile: HealthKit and Health Connect sync, consent screens, disconnect/delete | 3–4 wk | Spike approved | **High** (store review of health permissions) |
| Notifications infrastructure (PB2): mobile local notifications first; web push later | 2–3 wk | Package approval; lock-screen privacy copy | Medium |
| Reminder delivery for cycle, screening, appointments, movement | 1.5–2 wk | Notifications | Medium |
| Mood calendar, symptom-on-cycle calendar, guided breathing (free) | 2–3 wk | None | Low |
| Mobile parity: water, sleep, symptoms, shared cycle calculation package | 3–4 wk | Shared package decision | Medium |
| Privacy policy and notices update; app-store declarations | — | Legal review (doc 10 §5) | **High** (blocks store release) |
| **P1 total** | **≈ 20–27 wk** | | |

## P2 — Premium differentiation

**Hard gate:** subscription restoration (Option B) designed and approved, migrations applied, payments approved. Until then, premium features can be built behind `useEntitlement` with everything allowed in development only, but **must not ship gated**.

| Item | Effort | Dependencies | Risk |
|---|---|---|---|
| Central entitlement layer: catalogue keys, `useEntitlement`, `<Entitled>`, lint/test rule against plan checks in pages | 2–3 wk | Subscription restoration (PB1) | Medium |
| Preview cards and upgrade copy per doc 04 §5 | 1 wk | Entitlement layer | Low |
| Advanced cycle, activity, sleep, stress and nutrition insights with data thresholds and explanations | 5–7 wk | P1 data; minimum-data rules | Medium (explanation quality) |
| Detailed and printable reports, appointment-prep summary | 3–4 wk | Insights | Medium |
| Dashboard personalisation (reorder, extra widgets) | 1.5–2 wk | Dashboard | Low |
| Medication and supplement reminders | 2–3 wk | Notifications; copy review | **High** (privacy and reliance) |
| Timeline, milestones, personal challenges, sleep routine planner, wellness calendar | 4–6 wk | P1 | Low–Medium |
| CareBox Stages 3–4 (per CareBox roadmap) | See CareBox doc 10 | CareBox B1–B5 | See CareBox doc 10 |
| **P2 total (excluding CareBox)** | **≈ 19–28 wk** | | |

**P2 status (30 Dec 2026, uncommitted):** Owner decision: dev-only until gated.
- **Started:**
  - Entitlement layer in `src/features/entitlements/`. `premiumCatalog.ts` holds the new keys, kept outside `subscription/entitlements.ts` because the 0044 drift test pins that file. `resolveEntitlement` / `useEntitlement` allow everything in development builds and nothing in production. `<Entitled>` renders nothing in production.
  - A test fails if a plan-ID comparison appears outside the subscription module.
  - First feature: the 30-day activity trend (`advanced_activity`) on the dev-only Activity page. It needs 14 days with steps, plus 5 in each 15-day half to compare. Gaps are never counted as 0.
- **Deliberately not built:** preview and upgrade cards. A "Premium" badge on something nobody can buy would break doc 04 §5. They come with subscription restoration.
- **Also done this turn (owner approval):**
  - The activity/water SQL moved to `supabase/migrations/0027c_activity_and_hydration.sql`. Not verified, not applied.
  - The mobile health and notification packages are installed and the native adapters written (doc 13 §5). Not yet tried on a device.
- **Remaining P2:**
  - printable reports and appointment prep
  - dashboard personalisation
  - other advanced insights
  - medication reminders (needs notification copy review)
  - timeline and challenges
  - wiring production gating to the restored subscription check

## P3 — Expansion

| Item | Effort | Dependencies | Risk |
|---|---|---|---|
| Device sleep sync (nightly duration with source) | 2–3 wk | P1 sync; schema change to `sleep_entries` | Medium |
| Background sync | 2–3 wk | Platform background APIs; battery testing | Medium |
| Direct wearable APIs (per vendor) | 3–5 wk each | **Owner approval per processor**, OAuth, Edge Function, DPA | **High** |
| Caregiver sharing with consent | 6–10 wk | Dedicated safety design | **High** |
| Health document organiser | 5–8 wk | Storage security review | **High** |
| CareBox Stages 5–6 (pilot, scale) | See CareBox doc 10 | Pilot decisions (eligible plans, cadence, area/courier, support channel) | See CareBox doc 10 |
| Automation (rule-based nudges across trackers) | 3–4 wk | P2 insights | Medium |

## Sequencing notes

1. **Start P0 now.** It improves every user's experience and has no external blockers.
2. **Start the mobile spike early in P1**, because native build and store review timelines are the longest uncertain path.
3. **New migrations for P1 must not depend on held migrations.** Their numbering must be agreed against the held `0028–0054` set before writing them.
4. **Premium launches together with entitlements and payments**, not before; CareBox follows its own stages, starting Stage 4 only after subscription restoration.
5. **Every phase ends with:** web tests, typecheck, lint, the accessibility checks used on this branch (one main landmark, focus rings, AA contrast), production-bundle check for dev-only code, and RLS/deletion/export tests for any new table.
