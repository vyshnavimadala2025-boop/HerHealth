# 01 — Complete Platform Audit

**Status:** Planning document. Nothing here is implemented by this document.
**Audience:** SIRILA owner, product, design and engineering.
**Audited:** branch `ui/sirila-premium-redesign`, 30 December 2026, by reading the code, routes, migrations and mobile app. No hosted systems were accessed.

## How to read this folder

The same labels as `docs/product/carebox/` are used throughout:

- **Existing**: in the code and backed by approved migrations `0001–0027`, `0027a`, `0027b`.
- **Held**: written, but not approved for restoration (migrations `0028–0054`). Not available.
- **Proposed**: new design in this folder. Not built, not migrated, not approved.

A page or card existing does not mean the feature works. Each row below says what the page actually does with data.

---

## 1. Platform facts

| Area | What exists today |
|---|---|
| Web app | React 19, Vite 8, Tailwind 4, React Router. About 66 lazily loaded routes. |
| Mobile app | `mobile/`: Expo SDK 57, React Native 0.86. Screens: Welcome, Interaction Intelligence intro, Sign in/up, Home, Wellness, Insights, Reports, Profile, Settings. Features: check-ins, cycle tracking, goals, journal, stress & recovery, consent. **No health-platform, sensor or notification packages.** No `ios/` or `android/` folders (managed workflow). |
| Backend | Supabase (Postgres, Auth, RLS). Every wellness table has `user_id` and own-row RLS. |
| Feature flags (`featureAvailability.ts`) | `payments: 'paused'`, `aiConversation: 'unavailable'`, `interactionIntelligence: 'disabled'`, `carebox: 'disabled'`. |
| Plans and entitlements | **Held.** `0042–0046` define `subscriptions` (`free`/`premium`), `plans`, `feature_catalog`, `plan_entitlements`. Client code (`subscription/entitlements.ts`, `useEntitlements`, `RequireEntitlement`) exists but its schema is not restored. Today nothing is gated by plan. |
| Notifications | **None.** No push, no email, no in-app notification centre. `reminder_preferences` stores preferences only, and nothing reads them to send anything. |
| Data export | **Existing.** CSV and JSON download from Reports. Before P0 it covered check-ins, periods, journal, goals, goal progress, reminder preferences, symptoms, sleep, nutrition, stress & recovery, screening, and PCOS entries. Fertility and all pregnancy tables were added in P0 (30 Dec 2026). |
| Data deletion | **Existing.** `delete_my_wellness_data()` and account deletion (`0027b`) cover an explicit list of 22 tables. Any new table must be added to that list in a migration. |
| Admin data access | **Existing.** Admin RPCs return aggregates and account metadata (name, email, dates, onboarding, last active). `admin_user_detail` returns **no wellness data**. This should be kept. |
| Activity data | **None.** No steps, distance or active-minutes columns anywhere. `fertility_entries` and `pregnancy_entries` have a manual `exercise_minutes` field. |
| Water | Only as fields inside other logs: `nutrition_entries.hydration_glasses`, `fertility_entries.water_intake_glasses`, `pregnancy_entries.water_intake_glasses`. No standalone tracker. |

## 2. Approved tables (what features can build on)

`profiles` (with settings and onboarding), `daily_checkins` (mood, energy level, wellbeing, note), `period_records`, `journal_entries`, `pcos_wellness_entries`, `wellness_goals`, `goal_progress_entries`, `reminder_preferences` (activity types: check-ins, journaling, cycle tracking, goals, screening; weekday list), `fertility_entries`, `pregnancy_profiles`, `pregnancy_entries`, `pregnancy_appointments`, `pregnancy_checklist_items`, `pregnancy_milestones`, `pregnancy_kick_sessions`, `symptom_entries`, `sleep_entries` (duration minutes, quality), `nutrition_entries`, `stress_recovery_entries`, `screening_items`, `admin_roles`, `feedback_submissions`, `account_deletion_requests`.

## 3. Page-by-page assessment

Columns:
- **Does today**: real behaviour.
- **Limits / missing**: limitations and missing capabilities.
- **UX**: UI/UX issues.
- **Tier fit**: free/premium suitability.
- **Data**: database dependencies.
- **Privacy**: privacy notes.

### Member pages

| Page (route) | Does today | Limits / missing | UX | Tier fit | Data | Privacy |
|---|---|---|---|---|---|---|
| Dashboard (`/dashboard`) | Welcome hero, today's check-in form or result, suggested next step, journey snapshot, rule-based Wellness Insights, "Continue your journey" tiles. Subscription and Interaction Intelligence tiles hidden by flags. | No steps, water or sleep summary. No reminders list. Not personalisable. Cycle card exists as a component but is not on the page. | Long single column. Several sections repeat "go elsewhere" links. | Core free surface. Personalisation premium. | `daily_checkins`, `journal_entries`, `pcos_wellness_entries`, `period_records` (via insights) | Shows only the user's own data. |
| Cycle Tracker (`/cycle-tracker`) | Log period start/end and note. Overview with estimated cycle length and estimated next period (`cycleCalculations.ts`). History. | No calendar grid. No symptoms on the same view. No reminders delivered. No variability view. | Estimate labelled as estimate. Needs a month calendar. | Logging, calendar, estimate and history are free. Variability and long-term patterns are premium. | `period_records` | Sensitive. No sharing. |
| PCOS/PCOD Wellness (`/wellness-tracker`) | Daily observation checklist and note. History. | No trends over time. No appointment-prep summary. | 387-line page. Dense. | Logging free. Longitudinal comparisons and appointment report premium. | `pcos_wellness_entries` | Must never imply diagnosis. |
| Fertility Journey (`/fertility-journey`) | Daily log: cervical mucus, BBT, ovulation test, mood, energy, sleep quality, stress, nutrition, water, exercise minutes, intimacy, habits. | Overlaps check-ins, sleep, nutrition and stress logs (same facts entered twice). Not in CSV export. | Long form. | Logging free. Pattern views premium. | `fertility_entries`, `period_records` | Highly sensitive (intimacy, BBT). Export gap is a portability issue. |
| Pregnancy & Baby Growth (`/baby-growth`) | Pregnancy profile (due date, hospital, emergency contact, support person, birth plan notes), daily entries (incl. weight, blood pressure), appointments, checklist, milestones, kick sessions. | Not in CSV export. BP and weight have no ranges or explanation (correctly, no clinical interpretation). | Many sections on one page. | Free core. Appointment-prep report premium. | 6 `pregnancy_*` tables | Highly sensitive. Emergency contact is stored but must not be presented as an emergency service. |
| Hormone Balance (`/hormone-balance`) | Rule-based educational view computed from check-ins and period records. Learning centre. | No data of its own. "Hormone" framing over mood/energy data risks over-claiming. | Reads like a feature but is a lens over other data. | Education free. | `daily_checkins`, `period_records` | Wording must stay educational. |
| Symptom Explorer (`/symptom-explorer`) | Log symptoms, severity, timing and note. History. | No calendar or cycle overlay. No pattern view. | — | Logging free. Patterns premium. | `symptom_entries`, `period_records` | No diagnostic claims. |
| Sleep Intelligence (`/sleep-intelligence`) | Manual sleep duration and quality log. History. | No device data. No consistency or bedtime view. | "Intelligence" over manual entries over-promises. | Logging free. Trends, consistency and reports premium. | `sleep_entries` | Device data would need consent (doc 06). |
| Nutrition Companion (`/nutrition-companion`) | Meals logged, food categories, hydration glasses, note. | Hydration only inside nutrition entries. No goals. | — | Logging free. Goals, summaries and meal journal premium. | `nutrition_entries` | No diet prescription. |
| Stress & Recovery (`/stress-recovery`) | Stress level, recovery level, recovery actions, reflection. | No guided breathing. No trends page of its own. | — | Logging and a basic breathing exercise free. Trends and summaries premium. | `stress_recovery_entries`, `sleep_entries` | Must distinguish wellness support from mental-health care and signpost help. |
| Lifestyle Intelligence (`/lifestyle-intelligence`) | Combines sleep, nutrition, stress and periods. Lifestyle score, with untracked factors shown as unavailable (tested). | Environmental timeline uses mood/energy only. | Several sub-sections. Must keep "—" not 0%. | Snapshot free. Comparisons premium. | sleep, nutrition, stress, periods | — |
| Environmental Wellness (`/environmental-wellness`) | Static, educational page with a token-built illustration. | No data source (no air-quality or location integration). | Looks like a tracker but isn't. | Education free. | None | Any location integration would need consent and a third-party processor. Not recommended now. |
| Wellness Score (`/wellness-score`) | Score per time bucket from `calculateWellnessScore()` (Monthly Summary), null where not enough data. | Method not explained on the page. | Needs a "how this is calculated" panel. | Free with explanation. History premium. | check-ins, periods (via insights) | No health claim. |
| Insights hub and sub-pages (`/insights`, `/insights/ai`, `/weekly`, `/overview`, `/trends`, `/history`, `/recommendations`, `/reports`) | Rule-based weekly and monthly reflections, trends, history and recommendations from recorded data. `/insights/ai` is labelled "Rule-based, educational observations". | Route and nav name `ai` still suggest AI. Many overlapping views. | 8 sub-pages. Hard to know where to look. | Weekly summary free. Monthly, long-range and comparisons premium. | check-ins, periods, sleep, stress, reports | Keep the honest "Rule-based" labels. |
| AI Intelligence (`/ai`, `/ai/journal`, `/ai/:id`) | Shows "unavailable" state (`aiConversation: 'unavailable'`). Visual Insight separately disabled. | Held backend (`0028–0040`). RQ-05: `/ai` reachable and a 404 path is open. | Nav still shows "SIRILA Intelligence". | Out of scope until AI is approved. | Held | Do not enable. |
| Preventive Reminders (`/preventive-reminders`) | Reminder preferences form (activity type and weekdays). | **Nothing sends reminders.** | Users will expect reminders to arrive. | Free once delivery exists. | `reminder_preferences` | Notification content must not reveal health details on lock screens. |
| Preventive Screening Planner (`/preventive-screening-planner`) | Plan, complete and annotate screening items. | No reminder delivery. No education per item. | — | Free. | `screening_items` | — |
| Recovery Planner (`/recovery-planner`) | Recovery goals using goals, sleep and stress data. | Overlaps Goals. | — | Free. | goals, sleep, stress | — |
| Knowledge Hub (`/learn`) | 11 category tiles. All but one link to **tool pages**, not articles. One article page (`/womens-health`). | Very little educational content. No glossary. No search. | Promise larger than content. | Free, always (safety). | Static | Content needs medical review before publishing. |
| Journal (`/journal`) | Create, read, update and delete entries with a title. | No search or tags. | — | Free. | `journal_entries` | Private. |
| Goals (`/goals`) | Goals with category, target count/period, progress entries, status. | No movement or water goal types. | 350-line page. | Free. Custom schedules premium. | `wellness_goals`, `goal_progress_entries`, `reminder_preferences` | — |
| Reports (`/reports`) | Date range, summary, personal timeline, CSV export. | Export gaps (fertility, pregnancy). No PDF. | — | Basic report and export free. Detailed and printable reports premium. **Export always free.** | 12 tables | Portability right. |
| Profile (`/profile`) | Profile info, appearance (Light/Dark/System), password, account, data deletion. AI consent hidden. CareBox link (dev only). | No notification settings. No connected-devices section. | Doubles as Settings. | Free. | `profiles` | — |
| Settings | **No web settings page** (Profile serves). Mobile has a Settings screen. | — | Inconsistent across platforms. | Free. | — | — |
| Notifications | **Does not exist.** | — | — | — | — | — |
| Subscription (`/subscription`, `/subscription/history`) | Shows "Plans aren't available right now" (`payments: 'paused'`). Plan and checkout UI kept but unreachable. | Held schema (`0042–0054`). | — | — | Held | Do not activate. |
| Help Centre, Release Notes, Feedback, Coming Soon | Static help, release notes, feedback form, generic coming-soon page. | — | — | Free. | `feedback_submissions` | — |
| CareBox (`/carebox`, dev only) | Stage 2 prototype with illustrative data. 3D hero. Flag `disabled`. | No backend (doc set `docs/product/carebox/`). | — | Optional paid add-on (CareBox D1). | Proposed | See CareBox doc 07. |

### Admin pages

| Page | Does today | Notes |
|---|---|---|
| Overview, Users, User detail, Activity, Feedback, Feature usage, Platform health, Settings | Aggregates, account metadata, feedback triage, feature-usage counts, AI-safety card (shows expected error while AI is held). | Keep the rule that admins never see member wellness entries. |
| Plans, Subscriptions | Redirect to `/admin` while payments are paused. | Held. |
| CareBox (dev only) | Prototype. | Proposed. |

### Mobile screens

The mobile app covers a subset: check-ins, cycle tracking (with its own copy of the cycle calculation), goals, journal, and stress & recovery, plus a consent flow for the disabled Interaction Intelligence feature. Sleep, nutrition, symptoms, pregnancy, fertility, PCOS, reports export and education are web-only. Duplicated calculation logic (`mobile/src/features/cycleTracking/cycleCalculations.ts` vs `src/features/periods/cycleCalculations.ts`) is a drift risk.

## 4. Cross-cutting findings

1. **Reminders never arrive.** Preferences exist on two pages. No delivery channel exists. This is the largest gap between what the UI implies and what happens.
2. **The same fact is entered in several places.** Mood and energy appear in check-ins, fertility and pregnancy logs. Water appears in three tables. Exercise minutes appear in two. Any daily dashboard must pick one source per fact (doc 07 §4).
3. **No activity data at all.** Steps, distance and active minutes are entirely new (doc 05).
4. **Export is incomplete.** Fertility and pregnancy data cannot be exported, although they can be deleted. This should be fixed before any premium launch.
5. **Education is thin.** The Knowledge Hub mostly links to tools. A free tier that leans on education needs real, reviewed content.
6. **"Intelligence" naming over manual logs.** Sleep, Lifestyle and Hormone "intelligence" are rule-based views of manual entries. The M6 honesty work labels them "Rule-based". Page titles should match.
7. **Plan gating is dormant.** Entitlement code exists but cannot run until the subscription schema is restored (CareBox doc 06, Option B). This is the right time to define a single entitlement map (doc 04).
8. **Web and mobile differ.** Mobile has a subset of features and its own calculation copies.
9. **Insights sprawl.** Eight insight sub-pages overlap. Consolidation would help navigation.
10. **Accessibility baseline is good.** Single main landmark, focus rings and AA contrast were fixed on this branch. Keep these as acceptance criteria for new pages.

## 5. Blockers that affect everything in this folder

| ID | Blocker | Affects |
|---|---|---|
| PB1 | Subscription and entitlement schema held (`0042–0046`); payments paused | Any premium gating, CareBox |
| PB2 | No notification infrastructure (web push, email or mobile local notifications) | Reminders, streak nudges, movement reminders |
| PB3 | No health-platform integration on mobile; needs native packages and an Expo development build | Steps, distance, active minutes, device sleep |
| PB4 | No reviewed educational content | Knowledge Hub, free-tier education |
| PB5 | Export gaps (fertility, pregnancy) | Data portability promise |
| PB6 | AI held (`0028–0040`), RQ-05 open | Anything AI-labelled. Keep everything rule-based. |
