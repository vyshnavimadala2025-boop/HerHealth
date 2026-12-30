# 08 — Page-by-Page UX Enhancements

**Status:** Proposed. Current behaviour is described in doc 01 §3.

## 1. Standard every page should meet

### The six questions

Every feature page answers these in its header and first screen, in this order:

1. **What is this?** One-line description under the title.
2. **Why use it?** One sentence of benefit, with no health claims.
3. **What does it need?** Which logs feed it, and how much ("Uses your period logs. 2+ cycles for estimates.").
4. **What can I do here?** Primary action button, visible without scrolling.
5. **What does the data mean?** A "How this works" disclosure next to any number, estimate or score.
6. **What next?** One suggested action at the end (log, set a goal, read an article, export).

### Shared states (one component set, used everywhere)

| State | Pattern |
|---|---|
| Empty | Illustration (existing `WomanLineArt` or tokens), one sentence, primary action. No fake sample data. |
| Not enough data | "You've logged 1 of 3 cycles needed" with progress, instead of a blank chart |
| Loading | Skeleton matching final layout; no layout shift |
| Error | What failed, a retry button, and data already loaded stays visible. No raw error codes. |
| Unavailable feature | Neutral card explaining why (e.g. "Plans aren't available right now"). No dead links. |
| Offline (mobile) | Banner; logs queued where safe |

### Cross-page rules

- **Charts:** every chart has a text summary and an accessible table alternative. Missing days are gaps, not zeros. Axis labels and units are always shown. Colour is never the only signal.
- **Insight explanations:** every rule-based insight has a "Why am I seeing this?" line naming the data and rule.
- **Accessibility:** one main landmark, visible focus rings, AA contrast in light and dark (all fixed on this branch). Form errors are linked with `aria-describedby`. Touch targets are at least 44 px.
- **Mobile:** the primary action stays reachable with one thumb. Long forms are split into steps. Tables collapse to cards below 640 px.
- **Branding:** SIRILA tokens only; Fraunces for headings, Inter for body; restrained motion with a reduced-motion fallback.
- **Onboarding:** first visit to a tracker shows a 3-step inline intro that can be dismissed; never a modal wall.
- **Naming honesty:** pages built on manual logs and rules don't use "Intelligence" or "AI" in their titles (see renames below).

## 2. Per page

Each entry covers the six answers (Q1–Q6) and the top changes.

### Dashboard
See doc 07.

### Cycle Tracker
- **Q1–Q3:** Log your periods and see your cycle history. Helps you notice your own pattern. Needs period start dates; 2+ cycles for an estimate.
- **Q4–Q6:** Log a period, edit history, see estimate → "Set a period reminder".
- **Changes:** month calendar as the primary view; symptoms shown on calendar days; estimate shown as a range with the "Estimate" label; reminder setup inline once PB2 exists; empty state invites the first log.

### PCOS/PCOD Wellness
- **Q1–Q3:** Record daily observations to share with your clinician. Needs daily entries.
- **Q4–Q6:** Log, review history → "Prepare for your appointment" (premium report) or "Read about PCOS" (free).
- **Changes:** split the 387-line page into Log / History / Learn tabs; add a persistent "This doesn't diagnose PCOS" line; weekly observation grid.

### Fertility Journey
- **Changes:** stepwise form (body signs → wellbeing → notes); prefill mood and energy from today's check-in instead of asking twice; **add fertility entries to export (PB5)**; clear "not a contraceptive method" note on any fertile-window display.

### Pregnancy & Baby Growth
- **Changes:** tabs (Today, Appointments, Checklist, Milestones, Kick counts); appointment list feeds the dashboard "Coming up"; BP and weight entries carry "Discuss readings with your care team" without interpretation; emergency contact labelled "Saved for your reference. SIRILA does not contact anyone." **Add pregnancy tables to export (PB5).**

### Hormone Balance
- **Changes:** reframe as **"Cycle & mood patterns"** education: say plainly that SIRILA doesn't measure hormones; explain it uses check-ins and period logs; link to Knowledge Hub articles.

### Symptom Explorer
- **Changes:** calendar and cycle-day overlay; quick-add chips for common symptoms; "When to seek care" link (free safety content).

### Sleep (rename from "Sleep Intelligence" → "Sleep")
- **Changes:** last 7 nights chart with gaps; quick "last night" entry; device source label once synced (P3); consistency view as premium.

### Nutrition Companion
- **Changes:** one-tap water moved to the dashboard tracker (doc 05 §7); meal categories as chips; no calorie or diet prescriptions.

### Stress & Recovery
- **Changes:** add a free 1-minute guided breathing exercise (client-only animation with reduced-motion text fallback); help-line signposting card (content needs review per region).

### Lifestyle (rename from "Lifestyle Intelligence" → "Lifestyle overview")
- **Changes:** keep "—" for untracked factors (already tested); add a "How the lifestyle score is calculated" disclosure; link each factor to its tracker.

### Environmental Wellness
- **Changes:** label clearly as an educational guide; remove anything that looks like live readings; consider moving it into the Knowledge Hub.

### Wellness Score
- **Changes:** method disclosure (inputs, weighting, minimum data); history as premium; never show a score with insufficient data.

### Insights (8 sub-pages → 3)
- **Consolidate to:** *This week* (free), *Trends* (free 7-day, premium long-range), *Reports* (free basic, premium detailed).
- Rename `/insights/ai` content to "Your patterns (rule-based)"; keep a redirect from the old route.

### SIRILA Intelligence (`/ai`)
- Out of scope while AI is held. RQ-05 stays open. Recommend hiding the nav link while `aiConversation` is `unavailable` (needs owner decision; a flag behaviour change, not done here).

### Preventive Reminders and Screening Planner
- **Changes:** until delivery exists (PB2), say plainly at the top: "Reminders are saved but SIRILA can't send notifications yet." After PB2, show the next scheduled reminder and a test-notification button.

### Recovery Planner
- **Changes:** clarify how it differs from Goals, or merge into Goals as a "Recovery" category.

### Knowledge Hub
- **Changes:** distinguish **Articles** from **Tools**; search; glossary; "Reviewed by … on …" line on each article once a review process exists (PB4).

### Journal
- **Changes:** search, tags, optional prompts; private-by-default note.

### Goals
- **Changes:** add movement and water goal types; split the 350-line page into list and editor; streak display uses neutral copy.

### Reports
- **Changes:** "Export everything" always free and prominent; JSON export; printable view (premium detailed reports, free basic).

### Profile and Settings
- **Changes:** add a web **Settings** page (Notifications, Connected devices, Appearance, Privacy & data, Account) to match mobile; Profile stays for personal info.

### Notifications (new)
- In-app list of delivered reminders once PB2 exists; per-type toggles; quiet hours; lock-screen privacy (generic text).

### Subscription
- Unchanged while paused. When restored: plan comparison built from the doc 04 matrix; downgrade copy states that nothing is deleted.

### Help Centre, Feedback, Release Notes
- Help articles on data export, deletion and device connection.

### CareBox
- Follows `docs/product/carebox/03-CAREBOX-USER-EXPERIENCE.md`.

### Admin
- Keep the no-wellness-data rule. Add activity-integration counts (users connected per source), not per-user values. Feature-usage events for new trackers use counts only.

## 3. Mobile parity (P1–P2)

Bring to mobile: activity (with device sync), water, sleep, symptoms and export link. Move the duplicated cycle calculation into one shared package so web and mobile can't drift.
