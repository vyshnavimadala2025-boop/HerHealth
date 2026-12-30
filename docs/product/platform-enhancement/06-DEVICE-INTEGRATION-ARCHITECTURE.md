# 06 — Device Integration Architecture

**Status:** Proposed. The mobile app (`mobile/`, Expo SDK 57, React Native 0.86, managed workflow) has **no** health, sensor or notification packages today, and no native `ios/` or `android/` folders.

## 1. Scope

| In scope (P1) | Later (P3, each needs approval) | Out of scope |
|---|---|---|
| Read daily steps, distance and active minutes from Apple Health (iOS) and Health Connect (Android) | Read sleep duration; background sync; write mindful minutes or workouts back | Reading heart rate, cycle data, reproductive health data or any clinical records from the platforms; selling or sharing data; advertising use |
| Manual activity entry (web and mobile) | Wearable vendor cloud APIs | Location or GPS routes |

**Cycle data from the health platforms is deliberately excluded in P1.** It's among the most sensitive categories, and SIRILA already holds the user's own cycle logs. Importing it would create conflicts and raise review risk for little benefit.

## 2. Architecture

```mermaid
flowchart LR
  subgraph Phone
    HK[Apple Health] --- A
    HC[Health Connect] --- A
    A[SIRILA mobile app<br/>health adapter] --> Q[(local sync state<br/>AsyncStorage)]
  end
  A -- "upsert daily totals<br/>(user JWT, RLS)" --> S[(Supabase<br/>activity_daily)]
  W[SIRILA web] -- "read own rows" --> S
  W -- "manual entry" --> S
```

- **The phone talks to the platform. SIRILA's server never does.** Apple Health and Health Connect are on-device stores. There's no server-to-server path, and none is needed.
- **One adapter interface** in `mobile/src/features/activity/healthAdapter.ts` (proposed):
  `isAvailable()`, `requestPermissions(types)`, `getPermissionStatus()`, `readDailyTotals(from, to)` → `{ date, steps?, distanceM?, activeMinutes? }[]`, `openSystemSettings()`.
  An iOS and an Android implementation exist behind it. Tests use a fake adapter. This keeps native package choice replaceable.
- **Writes go through the normal Supabase client with the user's session.** No service-role key on the device. RLS enforces own-row access.

## 3. What has to change in the mobile project

| Change | Why | Risk |
|---|---|---|
| Add a HealthKit library and a Health Connect library (React Native or Expo modules) | Native platform access | **New npm packages. Owner approval required.** Choose in a spike: confirm maintenance, Expo SDK 57 / RN 0.86 compatibility, config-plugin support and licence. No package is named here because versions must be verified, not assumed. |
| Move from Expo Go to an **Expo development build** (`expo prebuild` or EAS Build) | Health libraries need native code | Changes the build and release process. Needs an Apple developer account, signing, and EAS or local Xcode/Android Studio builds. |
| iOS: HealthKit entitlement, `NSHealthShareUsageDescription` text | Required by Apple | App Review checks the usage text matches actual use |
| Android: Health Connect permissions in manifest, privacy-policy activity/rationale screen, Play Console health-data declaration | Required by Google Play | Play review of health permissions. Declare only steps, distance and exercise. |
| Notifications library (for reminders, PB2) | Movement and cycle reminders | Separate package approval. Can ship after sync. |

## 4. Consent and state

| Moment | What the user sees |
|---|---|
| Before the system prompt | A SIRILA screen saying exactly what is read (daily steps, distance, active minutes), what is not (no location, heart rate or cycle data), where it's stored (your SIRILA account), and how to stop. Buttons: "Continue" / "Not now". |
| System permission dialog | Platform-controlled. The user may grant some types only. |
| Partial grant | Show the metrics granted; show "No access" for the rest, with a link to system settings. |
| Revoked in system settings | Detected on next sync. The card shows "Access turned off". Synced history is kept until the user deletes it. |
| Disconnect in SIRILA | Asks "Keep synced history" (default) or "Delete synced activity from SIRILA". Stops future reads. Also points to system settings, because apps can't revoke platform permissions themselves on every OS. |

Consent is recorded locally (time and types granted) in P1. If audit needs it, a small `integration_consents` table (user_id, source, scopes, granted_at, revoked_at) can follow, covered by RLS, deletion and export.

## 5. Third-party wearables (P3, approval needed)

Garmin, Fitbit (Google), Oura, Samsung and others mostly reach Apple Health or Health Connect already, through their own apps. So the P1 integration covers many wearables **without** SIRILA becoming a processor of their APIs.

Direct vendor APIs would mean OAuth tokens stored server-side, webhooks, an Edge Function, data processing terms with each vendor, and a privacy-policy update. **Not proposed until the platform route proves insufficient.** Each vendor requires explicit owner approval.

## 6. Failure handling

| Failure | Behaviour |
|---|---|
| Platform unavailable (old Android without Health Connect) | Offer the install link (Android) or manual entry |
| Query error or timeout | Keep last stored values, show "Couldn't sync — try again", log a non-PII error code |
| Upsert fails (offline) | Retry on next foreground. Device remains the source of truth until it succeeds. |
| Conflicting values (re-sync) | Latest sync for (date, source) wins (doc 05 §3.5) |

## 7. Integration specification summary

| Topic | Apple Health (iOS) | Health Connect (Android) | Manual |
|---|---|---|---|
| Permissions | Read: step count, walking/running distance, exercise time | Read: steps, distance, exercise | None |
| Data sources | On-device store, aggregated across iPhone and Apple Watch and apps that write to it | On-device store, aggregated across apps that write to it | User |
| Sync frequency (P1) | On app open and return to foreground; manual refresh. Re-reads today and yesterday. | Same | On save |
| Duplicate prevention | Read **aggregated** daily totals (the platform deduplicates overlapping phone and watch samples). Unique `(user_id, activity_date, source)` row. | Same | One manual row per day |
| Conflict resolution | Latest sync for a date replaces earlier value for the same source. Device beats manual for display. Sources never summed. | Same | Shown in history, not added |
| Offline | Values stay on device; upsert retried on next foreground | Same | Saved when online (web); queued (mobile, P2) |
| Revoking | System Settings → Health → SIRILA; detected on next read | Health Connect app → app permissions; detected on next read | — |
| Data deletion | Disconnect → "Delete synced activity"; category deletion; `delete_my_wellness_data()` (once the new table is added) | Same | Same |
| Platform limitations | Health data unavailable on iPad in some configurations and in the web app; distance or exercise may be missing for phone-only users | Requires Health Connect (built into recent Android, installable on older); history-read window limited without an extra permission; some phones write no exercise data | Accuracy depends on user |

**Sleep synchronisation (P3, approval needed).** Both platforms expose sleep sessions, but definitions differ (in bed vs asleep; stages only on some devices). If added, store **one nightly duration per source** in `sleep_entries` with a new `source` column, never stages, and label it as a device estimate. Not part of P1.

**Not every device measures every metric.** The UI renders each metric independently, and a missing metric shows "—" with "Your device doesn't share this".

## 8. Spike checklist (before any implementation)

1. Shortlist health libraries; confirm compatibility with Expo SDK 57 / RN 0.86 and config plugins.
2. Build a development build on one iPhone and one Android phone; read 7 days of steps.
3. Confirm current Health Connect history-read limits and permission names.
4. Confirm current App Store and Google Play health-data policy requirements, including privacy-policy wording.
5. Measure the time and battery cost of foreground sync.
6. Write up the result for owner approval of packages and the build change.
