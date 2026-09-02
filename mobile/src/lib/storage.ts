/**
 * Local storage architecture decision (Section 17):
 *
 * - AsyncStorage (@react-native-async-storage/async-storage) for: Supabase's
 *   own session persistence (see supabaseClient.ts's `auth.storage` option
 *   — this matches Supabase's own official, documented default for React
 *   Native), app preferences, onboarding state, and consent state (this
 *   module's exports below, used by ../features/consent/consentStore.ts).
 *   Not encrypted at rest by itself — the same tradeoff Supabase's own
 *   quickstart makes by default, a deliberate Stage 1 choice, not an
 *   oversight.
 *
 * - expo-secure-store (iOS Keychain / Android Keystore-backed, genuinely
 *   encrypted at rest) is installed and available for values that
 *   specifically need that guarantee. None exist yet in Stage 1's scope.
 *   A hardened, SecureStore-backed session adapter (the pattern Supabase's
 *   own docs describe as recommended for production, using an encrypted-
 *   chunk wrapper since SecureStore has a small per-value size limit) is
 *   real, legitimate future work — deliberately deferred to Stage 10
 *   (Production Hardening) rather than built speculatively now, matching
 *   this stage's "smallest correct foundation" scope.
 *
 * - The Interaction Intelligence telemetry database and the full
 *   health-data database are explicitly OUT of scope for Stage 1
 *   (Section 17/22) — nothing in this file anticipates their schema.
 */
import AsyncStorage from '@react-native-async-storage/async-storage'

const APP_PREFIX = 'sirila'

export async function getAppPreference(key: string): Promise<string | null> {
  try {
    return await AsyncStorage.getItem(`${APP_PREFIX}:${key}`)
  } catch {
    return null
  }
}

export async function setAppPreference(key: string, value: string): Promise<void> {
  try {
    await AsyncStorage.setItem(`${APP_PREFIX}:${key}`, value)
  } catch {
    // Non-fatal — matches the web app's own established storage-failure
    // convention (see src/features/interactionIntelligence/consent.ts).
  }
}

export async function removeAppPreference(key: string): Promise<void> {
  try {
    await AsyncStorage.removeItem(`${APP_PREFIX}:${key}`)
  } catch {
    // Non-fatal.
  }
}
