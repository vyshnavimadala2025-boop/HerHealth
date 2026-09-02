import { supabase } from '../../lib/supabaseClient'
import { classifySirilaError } from '../../lib/errors'

/**
 * Mirrors the web app's src/features/auth/authService.ts's signUp/signIn/
 * signOut shape and behavior — same Supabase auth calls, same backend
 * (Section 9/10) — using the mobile error classifier (../../lib/errors.ts)
 * instead of a copy-pasted friendly-message map, so the two stay
 * independently reviewable.
 *
 * DELIBERATELY OMITTED for Stage 1: requestPasswordReset/updatePassword.
 * The web version's requestPasswordReset() calls
 * `redirectTo: window.location.origin + '/reset-password'` — exactly the
 * kind of web-specific browser code Section 9 says not to copy directly
 * into React Native (there is no `window.location` here). A correct
 * mobile equivalent needs a deep-link strategy (Expo Linking, a
 * registered URL scheme/universal link back into this app) that Stage 1's
 * "navigation architecture only" scope does not yet establish — adding a
 * fake or broken version now would be worse than omitting it and saying
 * so.
 */

export interface SignUpInput {
  fullName: string
  email: string
  password: string
}

export async function signUp({ fullName, email, password }: SignUpInput) {
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: { data: { full_name: fullName } },
  })
  if (error) throw classifySirilaError(error)
  return data
}

export interface SignInInput {
  email: string
  password: string
}

export async function signIn({ email, password }: SignInInput) {
  const { data, error } = await supabase.auth.signInWithPassword({ email, password })
  if (error) throw classifySirilaError(error)
  return data
}

export async function signOut() {
  const { error } = await supabase.auth.signOut()
  if (error) throw classifySirilaError(error)
}
