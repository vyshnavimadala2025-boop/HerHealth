# 09 — Additional Feature Prioritisation

**Status:** Proposed. Scores: H / M / L. Priority uses P0–P3 (doc 11).

| # | Feature | User value | Feasibility | Privacy risk | Clinical risk | Complexity | Tier | Dependencies | Recommendation |
|---|---|---|---|---|---|---|---|---|---|
| 1 | Water intake tracker | H | H | L | L | L | Free | New table | **P1. Yes.** |
| 2 | Daily step counter | H | M (mobile native) | M | L | M | Free | Docs 05–06, packages, dev build | **P1. Yes.** |
| 3 | Walking and activity streaks | M | H | L | L | L | Free | #2 | **P1. Yes**, neutral copy |
| 4 | Medication and supplement reminders (no prescribing) | H | M | **H** (medication names reveal conditions) | M (missed doses, wrong expectations) | M | Free | PB2, careful copy, generic lock-screen text | **P2.** User-entered names only; never suggest doses; "SIRILA is not a medication-safety tool" |
| 5 | Appointment and screening reminders | H | M | M | L | M | Free | PB2; existing `screening_items`, `pregnancy_appointments` | **P1** (after PB2) |
| 6 | Personal health document organiser | M | M | **H** (file storage of medical records) | L | H | — | Storage buckets, encryption, scanning, retention policy | **P3 / defer.** Large privacy surface. Revisit with security review. |
| 7 | Doctor appointment preparation | H | H | M | L | M | Premium | Existing logs; printable reports | **P2. Yes.** User picks sections |
| 8 | Health history timeline | M | H | L | L | M | Free (basic) | Existing Reports timeline | **P2.** Extend existing timeline |
| 9 | Emergency contact information | M | H | M | **M** (could be mistaken for an emergency service) | L | Free | Exists in pregnancy profile | **P2.** Profile-level field with "SIRILA does not contact anyone. In an emergency call your local emergency number." |
| 10 | Wellness habit challenges | M | M | L | L | M | Free (personal); Premium (programmes) | Goals | **P2**, personal only; no social leaderboards |
| 11 | Guided breathing exercises | M | H | L | L (note: stop if dizzy) | L | Free (basic) / Premium (library) | Content | **P1. Yes.** |
| 12 | Sleep routine planner | M | H | L | L | L | Premium | Sleep log | **P2** |
| 13 | Mood calendar | H | H | L | L | L | Free | `daily_checkins` | **P1.** A view over existing data |
| 14 | Menstrual symptom journal | H | H | L | L | L | Free | Existing symptoms + cycle | **P1.** Calendar overlay (doc 08) |
| 15 | Personalised wellness calendar | M | M | L | L | M | Premium | #5, #13, #14 | **P2** |
| 16 | Progress milestones | M | H | L | L | L | Free | Goals, streaks | **P2** |
| 17 | Daily wellness check-in | H | — | — | — | — | Free | **Exists** | Keep; surface on dashboard |
| 18 | Family or caregiver sharing (explicit consent) | M | L | **H** (coercion risk, sensitive data) | M | H | — | Sharing model, per-category consent, revocation, audit, RLS redesign | **P3 / defer.** Needs a dedicated safety design (coercive-control risks), not a quick feature. |
| 19 | Health data export | H | H | L | L | L | **Free, always** | Exists (partial) | **P0.** Fix fertility and pregnancy gaps; add JSON |
| 20 | Smart wearable integrations | M | L–M | **H** (third-party processors) | L | H | Free (data) | Doc 06 §5; per-vendor approval | **P3.** Via Apple Health / Health Connect first |

## Not recommended now

- **Social feeds, leaderboards and community** (not on the list, but often requested): moderation and privacy burden.
- **Symptom "checkers" or condition risk scores:** clinical risk; contradicts the no-diagnosis rule.
- **AI-generated advice:** blocked by the AI hold and the no-fabricated-AI rule.

## Shortlist by priority

- **P0:** #19 export fix.
- **P1:** #1 water, #2 steps, #3 streaks, #5 reminders (after PB2), #11 breathing, #13 mood calendar, #14 symptom journal view.
- **P2:** #4 medication reminders, #7 appointment prep, #8 timeline, #9 emergency info, #10 challenges, #12 sleep routine, #15 calendar, #16 milestones.
- **P3 / defer:** #6 documents, #18 sharing, #20 direct wearables.
