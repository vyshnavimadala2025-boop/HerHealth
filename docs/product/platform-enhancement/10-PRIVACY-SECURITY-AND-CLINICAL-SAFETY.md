# 10 — Privacy, Security and Clinical Safety

**Status:** Proposed requirements. This document is not a legal or clinical review. **SIRILA does not claim compliance** with any regulation or clinical standard. The items below need review by qualified legal, privacy and clinical professionals before launch.

## 1. What is already in place (Existing)

| Control | Where |
|---|---|
| Own-row RLS on every wellness table | Migrations `0001–0027b` |
| Admin RPCs return aggregates and account metadata, no wellness entries | `0023` and other admin RPCs |
| Category and full data deletion; account deletion requests | `0027b` (`delete_my_wellness_data`, `account_deletion_requests`) |
| CSV export (partial) | `reports/exportService.ts` |
| Medical disclaimer page; "Rule-based" labels on insights | `/medical-disclaimer`, M6 work |
| No service-role key in frontend; dev-only banner when the dev server points at hosted Supabase | Code, `017bc87` |
| CareBox data separation (preferences never visible to fulfilment, support or finance; privacy role logged) | CareBox doc 07 (Proposed) |

## 2. Requirements for every new feature in this folder

| Requirement | How it applies |
|---|---|
| Explicit consent for integrations | SIRILA explainer screen before the platform permission dialog; per-type grants respected; consent time recorded (doc 06 §4) |
| Minimum necessary data | Daily totals only for activity; no location, heart rate, samples or platform cycle data (doc 06 §1) |
| Clear purpose | Each permission and each new field has a one-line purpose shown to the user |
| Secure storage | Supabase with RLS; no health data in analytics events, logs, URLs or push payloads |
| User-controlled permissions | Connect, disconnect and partial grants; system-settings links |
| User-controlled deletion | Every new table added to `delete_my_wellness_data()`, category deletion and export **in the same migration that creates it** |
| RLS | Own-row policies; no admin select on wellness tables; tests in the migration suite |
| No admin exposure | Admin sees counts only (e.g. "312 users connected Health Connect"); no per-user activity |
| No health-data advertising | No ad SDKs; no sharing with marketing tools; personalisation stays inside SIRILA (doc 03 §H) |
| No misleading diagnostic claims | Copy review checklist (§4) on every page |
| No invented clinical recommendations | Goal presets are neutral and user-chosen; no "you should take…" |
| No fabricated AI results | Everything rule-based and labelled; AI stays held |
| Disclaimers | Short in-context lines (not walls of text) + link to `/medical-disclaimer` |

## 3. Higher-risk areas

| Area | Risk | Mitigation |
|---|---|---|
| Reminders and notifications | Lock-screen text reveals health information (period, medication, pregnancy) | Generic text by default ("A reminder from SIRILA"); detailed text opt-in |
| Medication reminders (P2) | Names reveal conditions; users may rely on it for safety-critical doses | User-entered names; generic notifications; explicit "not a medication-safety tool" |
| Fertility displays | Taken as contraception guidance | "Not a method of contraception" next to any fertile-window estimate |
| Pregnancy readings (BP, weight) | Users expect interpretation | No interpretation; "Discuss readings with your care team"; safety article on urgent symptoms (reviewed) |
| Stress and mood | Users in crisis | Signposting card with region-appropriate resources (needs review); never assess mental illness |
| Caregiver sharing (P3) | Coercion or controlled access | Deferred; requires a dedicated safety design |
| Device data | Treated as clinical | "Consumer device estimate" labels |
| Health platform policies | App rejection or removal | Declare only what's read; privacy policy updated before release; spike verifies current rules (doc 06 §8) |
| CareBox | Preferences linked to fulfilment staff | CareBox doc 07 separation; addresses only to delivery partner |

## 4. Copy review checklist (every page and notification)

- [ ] No words implying diagnosis, treatment, cure or prevention of a condition.
- [ ] Estimates are labelled "Estimate" and show their basis.
- [ ] Missing data says unavailable, never 0.
- [ ] No "AI", "smart" or "intelligent" for rule-based features.
- [ ] No guilt, shame or fear copy.
- [ ] Premium badge only on actually premium features (doc 04 §5).
- [ ] A "when to seek care" link where symptoms or readings are recorded.

## 5. Regulatory review to request (not claims)

The owner should obtain professional advice on at least:

- India's Digital Personal Data Protection Act, 2023 and its rules (consent, notice, deletion, data-principal rights), given SIRILA's market.
- Other jurisdictions where users are, if any.
- Whether any planned feature (especially medication reminders, pregnancy readings, fertility estimates) could fall under medical-device or software-as-medical-device rules in the target markets.
- Apple App Store and Google Play health-data policies.
- Consumer-protection rules for subscription renewals and cancellation (when payments resume).

## 6. Security tasks before P1 ships

1. RLS tests for each new table (own-row read/write; another user denied; admin denied).
2. Deletion and export tests include each new table.
3. Threat model for the mobile sync path (stolen session; tampered values: accepted as user-owned data, never used for anything with a financial or clinical effect).
4. Rate limits on upsert RPCs or inserts if abuse appears.
5. Privacy policy and in-app notices updated, reviewed and versioned.
