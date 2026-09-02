import type { AuthError } from '@supabase/supabase-js'

/**
 * Mobile error-handling foundation (Section 18). Mirrors the reasoning in
 * the web app's src/features/auth/authService.ts's toFriendlyMessage (a
 * curated map, never the raw provider message) but is not a copy of it —
 * that function is web-only-shaped (imports nothing RN-incompatible
 * itself, but living in this file keeps mobile's error vocabulary
 * independently reviewable rather than implicitly coupled to whatever the
 * web app's map happens to contain).
 */
export type SirilaErrorCategory = 'network' | 'auth' | 'session_expired' | 'backend_unavailable' | 'unknown'

export interface SirilaError {
  category: SirilaErrorCategory
  /** Always a fixed, safe, user-facing string — never the raw error's own message, which could contain implementation detail. */
  message: string
}

const AUTH_MESSAGES: Record<string, string> = {
  'Invalid login credentials': 'Incorrect email or password.',
  'User already registered': 'An account with this email already exists.',
  'Email not confirmed': 'Please confirm your email address before signing in.',
}

function isAuthError(error: unknown): error is AuthError {
  return typeof error === 'object' && error !== null && 'status' in error && 'message' in error
}

/**
 * Classifies any error this app might encounter into the small, fixed
 * category set Section 18 asks for, with a message that never echoes the
 * original error's own text unless it's already on the explicit allowlist
 * above. Network-level failures (no response at all) are distinguished
 * from a reachable-but-erroring backend, which is distinguished from an
 * auth-specific rejection.
 */
export function classifySirilaError(error: unknown): SirilaError {
  if (isAuthError(error)) {
    if (error.status === 401) {
      return { category: 'session_expired', message: 'Your session has expired. Please sign in again.' }
    }
    if (error.status && error.status >= 500) {
      return { category: 'backend_unavailable', message: 'SIRILA is temporarily unavailable. Please try again shortly.' }
    }
    return { category: 'auth', message: AUTH_MESSAGES[error.message] ?? 'Something went wrong. Please try again.' }
  }

  if (error instanceof TypeError && /network/i.test(error.message)) {
    // React Native's fetch throws a TypeError for a genuine network
    // failure (no connectivity, DNS failure) — matched by type +
    // message pattern rather than a library-specific error class, since
    // both Supabase's own fetch and any future direct fetch call in this
    // app can produce this shape.
    return { category: 'network', message: 'No internet connection. Please check your network and try again.' }
  }

  return { category: 'unknown', message: 'Something went wrong. Please try again.' }
}
