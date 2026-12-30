# 07 — Dashboard Redesign

**Status:** Proposed. Today's dashboard is described in doc 01 §3.

## 1. Purpose

The dashboard should answer three questions in under ten seconds:

1. **How am I doing today?** What I've logged and what's left.
2. **What's worth doing next?** One or two suggestions, not ten tiles.
3. **What's coming up?** Period estimate, reminders, screening and appointments.

## 2. Layout

```
┌──────────────────────────────────────────────────────────────┐
│ Good morning, <name> · Tue 30 Dec          [Customise]       │
├──────────────────────────────┬───────────────────────────────┤
│ TODAY                        │ COMING UP                     │
│ ┌─────────┐ Steps 4,210/6,000│ • Period estimate: in ~5 days │
│ │  ring   │ From Apple Health│   (estimate)                  │
│ └─────────┘ synced 7:40 am   │ • Pap smear due — Jan         │
│ Active min  18 / 30          │ • Antenatal visit Thu 10:00   │
│ Water       ●●●●○○○○ 4 / 8   │                               │
│ Sleep       7 h 10 m (you)   │ CHECKLIST                     │
│ Mood        Not logged  [Log]│ ☑ Water ☐ Check-in ☐ Journal │
├──────────────────────────────┴───────────────────────────────┤
│ SUGGESTED NEXT STEP  (one card, rule-based)                  │
├──────────────────────────────────────────────────────────────┤
│ THIS WEEK  (7-day strip: steps · sleep · check-ins)          │
├──────────────────────────────────────────────────────────────┤
│ YOUR TOOLS  (shortcuts the user has pinned)                  │
├──────────────────────────────────────────────────────────────┤
│ RECOMMENDED READING  (1–2 reviewed articles)                 │
├──────────────────────────────────────────────────────────────┤
│ CareBox card (only if flag on and member eligible)           │
└──────────────────────────────────────────────────────────────┘
```

Mobile: same order, single column, with the Today block first.

## 3. Widgets

| Widget | Free | Premium | Data | Empty or unavailable state |
|---|---|---|---|---|
| Steps and movement ring | ✓ | — | `activity_daily` (new) | "Connect or add steps" |
| Active minutes | ✓ | — | `activity_daily` | "—" |
| Water | ✓ | — | `hydration_daily` (new) | Empty glasses + "Tap to add" |
| Sleep last night | ✓ | — | `sleep_entries` | "Add last night's sleep" |
| Mood and energy | ✓ | — | `daily_checkins` | "Log how you feel" |
| Cycle: estimate and day | ✓ | — | `period_records` | "Log a period to see estimates" |
| Daily checklist | ✓ | — | Derived + user list | — |
| Reminders and upcoming | ✓ | — | `reminder_preferences`, `screening_items`, `pregnancy_appointments` | "Nothing scheduled" |
| Weekly summary strip | ✓ | — | Several | Gaps shown as gaps |
| Wellness score | ✓ | History | Insights | "Not enough data yet" with explanation |
| Monthly progress | — | ✓ | Several | Preview card |
| Personalised insight cards | — | ✓ | Rule-based | Preview card |
| Goal progress | ✓ | — | `wellness_goals` | "Set a goal" |
| Recommended reading | ✓ | — | Knowledge Hub (reviewed articles, PB4), chosen by rule from tracking preferences | Hidden until reviewed content exists |
| CareBox | Eligible members only | — | CareBox (proposed) | Hidden while `carebox: 'disabled'` |

## 4. One source per fact

The dashboard reads each fact from one source only:

| Fact | Source shown on dashboard | Also recorded in (not summed) |
|---|---|---|
| Mood and energy | `daily_checkins` | fertility, pregnancy entries |
| Water | `hydration_daily` | nutrition, fertility, pregnancy |
| Exercise or active minutes | `activity_daily` | fertility, pregnancy `exercise_minutes` |
| Sleep | `sleep_entries` | fertility `sleep_quality` (different meaning) |

## 5. Personalisation

- **Free:** show or hide widgets; pin up to four tool shortcuts.
- **Premium:** reorder widgets; additional widget types (monthly progress, insight cards).
- Stored in profile settings (proposed `profiles.dashboard_layout jsonb`). Kept on downgrade (doc 04 §4.4).
- Onboarding `tracking_preferences` (existing) seeds the default widget set.

## 6. Behaviour rules

- No widget shows 0 for missing data.
- Each number carries its source ("From Apple Health", "Entered by you", "Estimate").
- At most one upgrade card on the dashboard at a time. It can be dismissed for 30 days.
- No guilt copy ("You failed your goal"). Use neutral copy ("4,210 of 6,000 today").
- The existing single main landmark, focus rings and AA contrast remain acceptance criteria.
- Loading uses skeletons per widget; one failing widget does not break the page.

## 7. What gets removed or merged

- "Continue your journey" tiles → replaced by "Your tools" (user-pinned).
- Journey snapshot and Wellness insights → merged into "This week" and the insight card.
- Separate journal and PCOS dashboard cards → become optional widgets.
