# 05 — Daily Activity and Step Tracking

**Status:** Proposed. No activity data, tables or integrations exist today (doc 01 §1).

## 1. Goals

- Show steps, distance and active minutes for today, plus a 7-day history, to every free user.
- Never fabricate, estimate or fill in numbers SIRILA did not receive or the user did not enter.
- Work on web, where only manual entry is possible, and on mobile, which can also read Apple Health or Health Connect.
- Store as little as possible: **daily totals only**, no minute-level samples and no location.

## 2. Data sources

| Source | Platform | What SIRILA receives | Label shown |
|---|---|---|---|
| Apple Health (HealthKit) | iOS app | Daily step count, walking/running distance, exercise minutes | "From Apple Health" |
| Health Connect | Android app | Daily steps, distance, exercise sessions/active minutes | "From Health Connect" |
| Manual entry | Web and mobile | Whatever the user types | "Entered by you" |
| Wearable vendor APIs (Fitbit, Garmin, etc.) | Server-to-server | — | **Not proposed for P1.** Each is a new third-party processor and needs explicit owner approval (doc 06 §5). |

Phone motion sensors (pedometer) used directly by SIRILA are **not** proposed. The health platforms already deduplicate phone and watch counts. Counting ourselves would create a second, conflicting number.

## 3. Rules for numbers

1. **One source per day per metric.** If a device source exists for a day, it is shown. Manual entries for the same day are kept and visible in history, but are not added to the device number. Values from different sources are never summed.
2. **Unavailable is not zero.** The UI distinguishes:

   | State | Display |
   |---|---|
   | Not connected, no manual entry | "Connect Apple Health / Health Connect or add today's steps" |
   | Permission denied | "SIRILA doesn't have access to steps. You can change this in Settings." |
   | Platform not supported (web, old device) | "Step sync is available in the SIRILA mobile app. You can add steps manually." |
   | Connected, sync pending or stale (> 6 h) | Last value + "Last synced 7:40 am" + refresh |
   | Connected, platform returned no data for today | "No steps recorded yet today" |
   | Platform returned 0 | "0 steps" (only then) |

3. **Distance is never derived from steps by SIRILA.** If the platform gives no distance, show "—".
4. **Days use the user's local date**, stored with the IANA timezone at sync time. Travel across timezones keeps the date the platform reported.
5. **Corrections overwrite.** Platforms revise totals during the day (late watch sync). The latest sync for a date replaces the earlier value for that source.

## 4. Proposed data model

New table, through a new migration (not part of `0001–0027b`; needs approval):

```
activity_daily
  id              uuid pk
  user_id         uuid not null references auth.users on delete cascade
  activity_date   date not null           -- user's local date
  source          text not null check (source in ('healthkit','health_connect','manual'))
  steps           integer null check (steps >= 0)
  distance_m      integer null check (distance_m >= 0)
  active_minutes  integer null check (active_minutes between 0 and 1440)
  timezone        text null
  synced_at       timestamptz not null default now()
  created_at, updated_at timestamptz
  unique (user_id, activity_date, source)

movement_goals
  user_id         uuid pk references auth.users on delete cascade
  daily_steps     integer null check (daily_steps between 500 and 50000)
  daily_active_minutes integer null check (daily_active_minutes between 5 and 600)
  updated_at      timestamptz
```

Requirements for the migration:

- RLS enabled. Own-row select, insert, update and delete only. No admin read policy.
- Added to `delete_my_wellness_data()` (it refuses to run unless every listed table has RLS) and to category deletion ("Activity").
- Added to CSV export (and JSON export when built).
- `null` means "not provided". The UI never coerces `null` to 0.
- Admin analytics, if any, use counts of users with a connected source, never per-user values.

A per-source "connection" record (connected at, last sync, last error) is device-local on mobile in P1. Doc 06 §4 covers whether it needs a server table.

## 5. Features

### Free (P1)

| Feature | Behaviour |
|---|---|
| Today card | Steps, distance and active minutes, with a goal ring for steps. Source label and last-sync time. |
| 7-day history | Bars per day. Days with no data are shown as gaps, not zero bars. |
| Weekly summary | Total and days with data. Average uses only days with data and says so ("average of 5 days with data"). |
| Daily goal | User sets steps and/or active minutes. Neutral presets (e.g. 4,000 / 6,000 / 8,000 / custom). No claim that a number is medically recommended. |
| Streak | Consecutive days goal met. A missed day ends the streak with neutral copy ("New streak starts today"). Days without data don't count as misses if the source was disconnected. |
| Movement reminder | Opt-in, at a chosen time, only if today's goal isn't met. Lock-screen text is generic ("A gentle movement reminder from SIRILA"). Needs PB2. |
| Manual entry | On web and mobile. Editable and deletable. |

### Premium (P2)

14-day+ trends, monthly view, consistency, suggested goal adjustments, active-minute trends, activity vs sleep comparison (doc 03 §F).

## 6. Sync flow (mobile)

```mermaid
sequenceDiagram
  participant U as User
  participant App as SIRILA mobile
  participant HP as Apple Health / Health Connect
  participant DB as Supabase (activity_daily, RLS)

  U->>App: Opens Activity, taps "Connect"
  App->>U: Explains what is read (daily steps, distance, active minutes) and why
  App->>HP: Request read permission (steps, distance, exercise)
  HP-->>App: Granted / denied (per type)
  App->>HP: Query daily aggregates, last 7 days (initial)
  HP-->>App: Totals per local date
  App->>DB: upsert (user_id, date, source) — own row via RLS
  Note over App,DB: On app open / foreground, re-query today and yesterday<br/>and upsert. No background sync in P1.
  U->>App: Disconnect
  App->>U: "Keep synced history" or "Delete synced activity"
  App->>DB: delete where source = healthkit/health_connect (if chosen)
```

- **Foreground sync only in P1.** Background delivery adds battery, review and complexity cost. It's a P3 option.
- **Initial backfill: 7 days** (Health Connect limits how far back an app can read without an extra permission. Verify the current limit in the spike).
- Web reads `activity_daily` only. It cannot connect to the health platforms.

## 7. Water tracking (same pattern)

Water also gets a tracker of its own on the dashboard (doc 02 §B). Proposed `hydration_daily (user_id, date, glasses, updated_at)`, manual only, with the same RLS, deletion and export requirements. Existing `hydration_glasses` fields in nutrition, fertility and pregnancy logs are left as they are. The dashboard shows the hydration tracker value only and links to the others, so totals are never double-counted. Merging the fields is a later data-model decision.

## 8. Testing (when implemented)

- Unit: the state matrix in §3 (each state renders the right copy; `null` never renders as 0).
- Unit: source precedence (device beats manual; never summed).
- Unit: streak logic across disconnected days and timezone changes.
- Migration tests: RLS own-row only; included in deletion and export.
- Device: manual QA on a real iPhone and Android phone (simulators provide little health data).
