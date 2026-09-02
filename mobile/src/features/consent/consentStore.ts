import { getAppPreference, setAppPreference } from '../../lib/storage'
import { CONSENT_STATES, type ConsentPurpose, type ConsentState } from '../../types/consent'

/**
 * The consent foundation (Section 16): a per-purpose, 3-state store, off
 * by default, with a boundary check (isCaptureAllowed) meant to be called
 * at the actual point of data capture — not only checked once by a
 * screen's UI. No purpose besides 'interaction_intelligence' is defined
 * yet (Section 15's telemetry capture itself is explicitly out of scope
 * for Stage 1); this module only establishes that the check exists and
 * defaults safely.
 */

function storageKey(purpose: ConsentPurpose): string {
  return `consent:${purpose}`
}

function isValidState(value: string | null): value is ConsentState {
  return value !== null && (CONSENT_STATES as readonly string[]).includes(value)
}

/** Absent/corrupt storage reads as 'not_consented' — the safe default (Section 16: "Default: Telemetry = OFF"). */
export async function getConsentState(purpose: ConsentPurpose): Promise<ConsentState> {
  const raw = await getAppPreference(storageKey(purpose))
  return isValidState(raw) ? raw : 'not_consented'
}

export async function grantConsent(purpose: ConsentPurpose): Promise<void> {
  await setAppPreference(storageKey(purpose), 'consent_granted' satisfies ConsentState)
}

export async function revokeConsent(purpose: ConsentPurpose): Promise<void> {
  await setAppPreference(storageKey(purpose), 'consent_revoked' satisfies ConsentState)
}

/** The actual boundary check a future capture module should call — see Section 16: "enforce consent at the actual data-capture boundary." */
export async function isCaptureAllowed(purpose: ConsentPurpose): Promise<boolean> {
  return (await getConsentState(purpose)) === 'consent_granted'
}
