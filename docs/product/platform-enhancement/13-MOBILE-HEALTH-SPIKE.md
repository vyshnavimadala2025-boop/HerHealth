# 13 — Mobile Health Integration Spike

**Status:** Packages installed and adapters written, 30 Dec 2026, on owner approval (P2 turn). **Nothing has been tried on a device yet.** Sections 1–3 are the original research; section 5 records what was installed.
**Audience:** owner (package approval) and the mobile engineer.

## 1. What was built without packages

In `mobile/src/features/activity/`:

| File | Purpose |
|---|---|
| `healthAdapter.ts` | The `HealthAdapter` interface (availability, permissions, daily totals, system settings) plus `createUnavailableHealthAdapter()`, used until a package is approved. It reports "not built yet" and reads nothing. |
| `fakeHealthAdapter.ts` | In-memory adapter for tests and previews. |
| `activitySync.ts` | Foreground sync rules: reads only granted metrics; 7 days on first sync, then today and yesterday; missing values stay `null`; empty days write nothing; never prompts by itself. |
| `activitySync.test.ts` | 7 Jest tests, passing. |

Once a package is approved, the iOS and Android implementations of `HealthAdapter` are the only new code that touches native APIs. Everything else is already tested.

## 2. Candidate packages (to verify, not yet chosen)

| Need | Candidate | What was found | Still to verify in the spike |
|---|---|---|---|
| Apple Health (iOS) | `@kingstinct/react-native-healthkit` | Ships an Expo config plugin. Needs a development client and does not work in Expo Go. The latest version found was 14.0.1. Its plugin enables the **background-delivery entitlement by default**, so we would turn that off with `background: false`, since P1 is foreground only. | Compatibility with Expo SDK 57 / React Native 0.86; how it reads daily statistics (deduplicated totals); licence; release cadence |
| Health Connect (Android) | `react-native-health-connect` | From v4 the Expo integration is built in (no separate `expo-health-connect`). Needs a development build (`eas build --profile development`). | Compatibility with SDK 57 / RN 0.86; the exact **aggregate** API name for deduplicated daily steps (search results showed `readRecords` but not the aggregate call); licence |
| Reminders (both) | `expo-notifications` (first-party Expo module) | Local notifications fit P1's reminder delivery. Install with `npx expo install` so the version matches the SDK. | Permission flow on Android 13+ and iOS; lock-screen text stays generic (doc 10 §3) |

Alternatives seen but not recommended for P1: other forks of `react-native-health`, and commercial aggregation SDKs, which would be new third-party processors (doc 06 §5).

## 3. Platform facts that shape the design

- **Health Connect history:** by default an app can read data only from up to **30 days before the first permission grant**. Reading further back needs the separate `READ_HEALTH_DATA_HISTORY` permission. P1 reads 7 days, so it does **not** request that permission.
- On Android 14 and later there is no history limit on an app's **own** data; the 30-day limit still applies to other apps' data.
- Uninstalling the app revokes all Health Connect permissions, and users can revoke access at any time in Health Connect settings. The sync code already treats "no granted metrics" as a normal state.
- Both libraries need a development build. Expo Go cannot load them.

## 4. Steps to finish the spike

1. ~~Install the two health packages and `expo-notifications`.~~ Done (section 5).
2. ~~Add the config plugins.~~ Done (section 5).
3. Build development clients with `eas build --profile development` for one iPhone and one Android phone. This needs the owner's Apple developer account and Google Play setup.
4. ~~Implement `HealthAdapter` for iOS and Android.~~ Done, tested with fake clients only (section 5).
5. Read 7 days on real devices. Compare with the Health and Health Connect apps' own totals.
6. Measure sync time on app open.
7. Check the current App Store and Google Play health-data declarations and privacy-policy wording.
8. Report back for go/no-go before any release work.

## 5. What was installed (30 Dec 2026)

| Package | Version | Licence | Why |
|---|---|---|---|
| `@kingstinct/react-native-healthkit` | 16.2.0 | MIT | Apple Health reads. Needs React Native >= 0.79. |
| `react-native-nitro-modules` | ^0.37.2 | MIT | Required by the HealthKit package (>= 0.35). |
| `react-native-health-connect` | 5.2.0 (pinned) | MIT | Health Connect reads. 6.0.0 needs React Native >= 0.89, and SIRILA is on 0.86.2. |
| `expo-notifications` | ~57.0.26 | MIT | Local reminders (P2). Not used by any screen yet. |
| `expo-build-properties` | ~57.0.24 | MIT | Raises Android minSdkVersion to 26, which Health Connect requires (Expo's default is 24). |

`mobile/app.json`:
- HealthKit plugin: `background: false` (no background-delivery entitlement), `NSHealthUpdateUsageDescription: false` (no write access), and read-only usage text.
- `android.permissions`: `health.READ_STEPS`, `health.READ_DISTANCE`, `health.READ_EXERCISE` only.
- `expo-build-properties`: `android.minSdkVersion: 26`. This drops Android 7 phones.
- `expo-notifications` plugin with default options.
- `npx expo config --type introspect` confirms the resolved entitlement is only `com.apple.developer.healthkit`, with no background-delivery entitlement.

New code in `mobile/src/features/activity/`:
- `healthKitAdapter.ts`: daily `cumulativeSum` per metric (Apple removes phone and watch overlap itself). Apple never tells an app whether read access was refused, so a refused metric reads as "not provided" (null), never 0.
- `healthConnectAdapter.ts`: daily `aggregateRecord` per granted metric. A day with no contributing app is "not provided", not 0. Up to 21 small calls for a 7-day sync, which is simpler than parsing grouped buckets.
- `healthDates.ts`: local-day ranges.
- `platformHealthAdapter.ts`: loads each package only on its own platform. Web and Expo Go fall back to the unavailable adapter.
- `nativeHealthAdapters.test.ts`: 10 Jest tests with fake clients.

Not done yet: no screen calls `createPlatformHealthAdapter()`; a development build (`eas build --profile development`) and real phones need the owner's Apple developer and Google Play accounts.

## Sources

- [@kingstinct/react-native-healthkit README (14.0.1)](https://cdn.jsdelivr.net/npm/@kingstinct/react-native-healthkit@14.0.1/README.md)
- [@kingstinct/react-native-healthkit config plugin source](https://cdn.jsdelivr.net/npm/@kingstinct/react-native-healthkit@14.0.1/app.plugin.ts)
- [react-native-health-connect wiki](https://github.com/matinzd/react-native-health-connect/wiki)
- [react-native-health-connect releases](https://github.com/matinzd/react-native-health-connect/releases)
- [Health Connect: read raw data](https://developer.android.com/guide/health-and-fitness/health-connect/develop/read-data?authuser=2)
- [Health Connect: read aggregated data](https://developer.android.com/guide/health-and-fitness/health-connect/develop/aggregate-data?authuser=7)
- [Health Connect permission reference](https://developer.android.com/reference/kotlin/androidx/health/connect/client/permission/HealthPermission)
