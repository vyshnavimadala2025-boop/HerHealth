# 02 — Free Tier Features

**Status:** Proposed. Labels: Existing / Held / Proposed (see doc 01).

## 1. Principles

1. **The free tier must be useful by itself, for years.** A registered user who never pays should still have daily tracking, cycle logging, education, reminders and full control of their data.
2. **No artificial crippling.** No caps on how many entries can be logged, no history cut-offs, no "3 journal entries per month".
3. **Safety and control are never paid.** Education about warning signs, data export, data deletion, privacy settings, consent controls and account controls are free.
4. **Premium adds depth, not access.** Free shows *what you recorded*. Premium adds *long-range patterns, comparisons, detailed reports and personalisation* (doc 03).
5. **Unavailable is shown as unavailable.** No zeros or invented values for missing data.

## 2. Free capabilities

Status column:
- **E**: Existing and working.
- **P**: Partial (exists but incomplete).
- **N**: New (proposed).

### A. Daily activity tracking

| Capability | Status | Notes |
|---|---|---|
| Today's steps | N | From Apple Health or Health Connect on mobile (doc 06). Manual entry anywhere, labelled "Entered by you". |
| Distance walked | N | From the same source as steps. Never estimated from steps by SIRILA. |
| Active minutes | N | Platform "exercise minutes" where available. Otherwise manual. |
| Daily movement goal | N | User-chosen. Neutral presets; no medical target. |
| Daily history and weekly summary | N | 7-day bars and totals. |
| Basic streaks | N | Days the goal was met. A missed day is shown calmly, without shaming copy. |
| Movement reminders | N | Needs notification infrastructure (PB2). |
| Completion indicator | N | Ring or bar on the dashboard. |
| Last sync time and disconnect | N | Always visible when a device source is connected. |

Full design: doc 05.

### B. Basic daily wellness dashboard

| Capability | Status | Notes |
|---|---|---|
| Today's steps and movement progress | N | Shows "Not connected" or "No steps yet today", never 0 unless 0 was recorded. |
| Sleep duration | P | Manual `sleep_entries` exist. Device sleep is a later option (doc 06). |
| Water intake tracker | N | A one-tap glass counter. Proposed new daily table rather than reusing nutrition entries (doc 05 §7). |
| Mood and energy check-in | E | `daily_checkins`. |
| Basic symptom journal | E | `symptom_entries`. |
| Simple activity history | N | — |
| Daily wellness checklist | N | User-chosen items (e.g. water, steps, check-in, journal). Ticks derive from data where possible. |

### C. Basic menstrual wellness

| Capability | Status | Notes |
|---|---|---|
| Period start/end logging | E | `period_records`. |
| Cycle calendar | P | List and overview exist. A month calendar is needed. |
| Next-period estimate | E | Shown only with enough history and always labelled "Estimate". |
| Cycle history | E | — |
| Symptom logging | E | — |
| Period reminders | P | Preference exists. Delivery missing (PB2). |
| Personal notes | E | Period note and journal. |

### D. Knowledge and education

| Capability | Status | Notes |
|---|---|---|
| Knowledge Hub core content | P | Tiles exist. Real articles are mostly missing (PB4). |
| Menstrual, general wellness, nutrition, sleep and activity, preventive education | N | Written and medically reviewed before publishing. |
| Glossary | N | Plain-language terms used across the app. |
| Safety information ("when to seek care") | N | Always free and linked from relevant trackers. |

### E. Personal wellness tools

| Capability | Status | Notes |
|---|---|---|
| Journal | E | — |
| Daily goals | E | Add movement and water goal types (N). |
| Basic reminders | P | Delivery missing (PB2). |
| Wellness checklist | N | See B. |
| Profile and preferences | E | — |
| Data export | E | CSV and JSON. Fertility and pregnancy added in P0. |
| Account and privacy controls | E | Deletion by category and all data, account deletion, theme. |

## 3. What free users keep, always

- All their recorded history, viewable, with no time limit.
- Export of everything they recorded, in CSV (and JSON when added).
- Deletion of any category, all data, or the account.
- Integration consent controls: connect, disconnect, delete synced data.
- Education and safety content.
- The rule-based weekly summary.

## 4. Free-tier success measures (proposed)

| Measure | Why |
|---|---|
| Day-7 and day-30 return rate | Long-term usefulness |
| Days with at least one logged item per active user per week | Habit formation |
| Integration connect rate and disconnect rate | Trust and value of activity tracking |
| Reminder opt-in rate and reminder-to-log conversion | Whether reminders help |
| Export and deletion requests completed without support | Control working as promised |

No measure should be optimised with dark patterns (fake urgency, guilt streaks, hidden cancellation).
