import type { User as SupabaseUser } from '@supabase/supabase-js'

/**
 * The mobile app's own view of an authenticated user — a narrow Pick from
 * Supabase's own User type, not a hand-redefined duplicate of it (Section
 * 6: "do not duplicate backend schemas unnecessarily"). Extend this only
 * when a real screen needs a field it doesn't yet expose.
 */
export type SirilaAuthUser = Pick<SupabaseUser, 'id' | 'email' | 'created_at'>

/**
 * Minimal profile shape Stage 1's screens actually reference. Deliberately
 * NOT a full mirror of the web app's public.profiles table — this repo's
 * mobile project has no service layer reading that table yet (Stage 2+),
 * so hand-declaring every column now would be duplicating a schema this
 * code doesn't use, guessing at fields, or both. Widen this once a real
 * mobile profile-fetching service exists and can inform it from the
 * actual query shape, not before.
 */
export interface SirilaProfile {
  id: string
  fullName: string | null
  email: string | null
}
