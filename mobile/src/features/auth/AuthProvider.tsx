import { useEffect, useMemo, useState, type ReactNode } from 'react'
import type { Session, User } from '@supabase/supabase-js'
import { supabase } from '../../lib/supabaseClient'
import { AuthContext, type AuthStatus } from './AuthContext'

interface AuthState {
  status: AuthStatus
  user: User | null
  session: Session | null
}

/**
 * Mirrors the web app's src/features/auth/AuthProvider.tsx state-machine
 * pattern exactly (getSession() once, then subscribe via
 * onAuthStateChange, with an `active` flag guarding against a state
 * update after unmount) — that pattern is already platform-neutral, it
 * uses only supabase-js's own API surface, never a DOM/browser global, so
 * mirroring it closely here is a deliberate reuse of a proven design, not
 * an accidental near-copy of "web-specific" code (Section 9 only warns
 * against copying the parts that ARE web-specific, e.g. authService.ts's
 * `window.location.origin` — see authService.ts in this directory for how
 * that's handled instead).
 */
function AuthProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<AuthState>({ status: 'loading', user: null, session: null })

  useEffect(() => {
    let active = true

    supabase.auth
      .getSession()
      .then(({ data: { session } }) => {
        if (!active) return
        setState({ status: session ? 'authenticated' : 'unauthenticated', user: session?.user ?? null, session })
      })
      .catch(() => {
        if (!active) return
        setState({ status: 'unauthenticated', user: null, session: null })
      })

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      if (!active) return
      setState({ status: session ? 'authenticated' : 'unauthenticated', user: session?.user ?? null, session })
    })

    return () => {
      active = false
      subscription.unsubscribe()
    }
  }, [])

  const value = useMemo(() => state, [state])

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export default AuthProvider
