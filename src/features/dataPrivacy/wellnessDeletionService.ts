import { supabase } from '@/lib/supabaseClient'

/** Per-table counts returned by the server. Counts only — never content. */
export type WellnessDeletionCounts = Record<string, number>

/**
 * Deletes all of the signed-in user's wellness data in ONE server-side
 * transaction (`public.delete_my_wellness_data`, migration 0027b).
 *
 * The function takes no arguments: the server resolves the user from the
 * session token (`auth.uid()`), so it can never target another account.
 * Either every category is deleted or none is — there is no partial result
 * to report. The account, name, email, onboarding status and feedback are
 * kept; age range, tracking preferences and the PCOS tracking setting are
 * reset.
 */
export async function deleteAllWellnessData(): Promise<WellnessDeletionCounts> {
  const { data, error } = await supabase.rpc('delete_my_wellness_data')
  if (error) {
    throw new Error('We couldn’t delete your data. Nothing was changed — please try again.')
  }
  return (data ?? {}) as WellnessDeletionCounts
}
