# 03 — Premium Features

**Status:** Proposed. Premium cannot launch until the subscription schema is restored and payments are approved (doc 01, PB1).

## 1. What premium is, and is not

Premium means **depth**: longer-range patterns, comparisons across trackers, detailed and printable reports, and personalisation.

Premium is **not**:
- logging, history, export or deletion;
- safety information;
- a lock on any basic tracker.

### Rules for every premium insight

1. **Data thresholds.** An insight appears only when enough data exists. Otherwise the page says how much more data is needed ("Log 2 more cycles to see variability").
2. **Rule-based and explained.** Every insight shows how it was derived. No "AI" label while AI is held.
3. **No diagnosis, treatment or medical prediction.**
4. **Device data is not clinical data.** Steps and sleep from phones and wearables are labelled as consumer estimates.

## 2. Premium capabilities

Columns:
- **Minimum data**: proposed threshold before the insight shows.
- **Builds on**: existing data it uses.
- **Guardrail**: safety rule.

### A. Advanced cycle intelligence

| Capability | Minimum data | Builds on | Guardrail |
|---|---|---|---|
| Long-term cycle pattern view (12+ months) | 4 cycles | `period_records` | Descriptive only |
| Cycle-length variability trend | 4 cycles | `period_records` | No "irregular = condition" language; link to education on when to talk to a clinician |
| Symptom-by-cycle-day comparison | 3 cycles with symptoms | `symptom_entries` | "You recorded…", never "you will" |
| Detailed monthly cycle report (printable) | 1 cycle | Both | Includes the disclaimer |
| Advanced reminder customisation (times, lead days) | — | `reminder_preferences` (extend) | Needs PB2 |

### B. Advanced PCOS/PCOD wellness

| Capability | Minimum data | Guardrail |
|---|---|---|
| Longitudinal observation trends | 4 weeks | Does not diagnose or suggest treatment |
| Lifestyle vs observation comparison (sleep, stress, activity) | 4 weeks each | Correlation wording only |
| Personal habit tracker | — | User-defined habits |
| Appointment-preparation report | Any | Lists what the user recorded and questions they wrote |
| Structured health journal (prompts) | — | — |

### C. Advanced sleep

| Capability | Minimum data | Guardrail |
|---|---|---|
| Duration trend, consistency (bed/wake variability) | 14 nights | Consumer estimate, not a sleep study |
| Weekly and monthly sleep reports | 7 nights | — |
| Sleep vs activity comparison | 14 days of both | Correlation only |
| Bedtime routine tracking | — | — |
| Sleep quality self-assessment trend | 14 entries | — |

### D. Advanced nutrition

| Capability | Guardrail |
|---|---|
| Personal nutrition and hydration goals | User-chosen. No condition-specific diets. |
| Meal journal with tags | — |
| Weekly nutrition summary and hydration trend | — |
| Meal-planning *ideas* (educational, general) | Not prescriptions. Reviewed content only. |

### E. Advanced stress and recovery

| Capability | Guardrail |
|---|---|
| Mood and stress trends | Signpost help resources. Never assess mental illness. |
| Recovery journal prompts | — |
| Extended guided relaxation library | The basic breathing exercise stays free |
| Habit consistency and weekly recovery summary | — |

### F. Advanced activity

| Capability | Minimum data | Guardrail |
|---|---|---|
| Weekly and monthly step trends | 14 days | — |
| Consistency (days active per week) | 14 days | — |
| Suggested goal adjustments ("You met 6,000 on 5 of 7 days. Try 6,500?") | 14 days | User accepts or ignores. No health claims. |
| Active-minute trends | 14 days | — |
| Activity vs sleep comparison | 14 days of both | Correlation only |

### G. Advanced wellness reports

| Report | Format |
|---|---|
| Weekly and monthly wellness report | In-app and printable (browser print to PDF first; server PDF later) |
| Cycle, activity, sleep and lifestyle reports | Same |
| Personal progress report (goals, streaks) | Same |
| Appointment-preparation summary | Printable. User chooses which sections to include. |

Free users keep the basic report and the CSV export (doc 02).

### H. Personalisation

| Capability | Consent and data note |
|---|---|
| Dashboard widgets: show, hide, reorder | Stored in profile settings. No extra data. |
| Custom goals and reminder schedules | — |
| Custom tracking preferences | Existing `tracking_preferences` in profiles |
| Wellness priorities (e.g. sleep, cycle, activity) | Used only to order content inside SIRILA. Never for advertising. |
| Relevant education suggestions | Rule-based from priorities. No third-party profiling. |

## 3. Downgrade behaviour

When premium ends, nothing is deleted. Premium views show a calm preview card, and the underlying entries remain visible in the free trackers and exports. Doc 04 §4.
