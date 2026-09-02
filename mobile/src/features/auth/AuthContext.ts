import { createContext } from 'react'
import type { Session, User } from '@supabase/supabase-js'

/**
 * Mirrors the web app's src/features/auth/AuthContext.ts state shape
 * (status/user/session) — the same underlying Supabase auth model
 * (Section 9/10), reached through the mobile-appropriate client in
 * ../../lib/supabaseClient.ts. Deliberately narrower than the web
 * version for Stage 1: no `profile`/`profileStatus`/`refreshProfile`
 * yet — this package has no mobile profile-fetching service built yet,
 * and guessing at that shape now would be inventing an unverified data
 * path rather than establishing a foundation. Add it once a real
 * getProfile()-equivalent exists for mobile.
 */
export type AuthStatus = 'loading' | 'authenticated' | 'unauthenticated'

export interface AuthContextValue {
  status: AuthStatus
  user: User | null
  session: Session | null
}

export const AuthContext = createContext<AuthContextValue | undefined>(undefined)
