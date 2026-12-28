import { FunctionsHttpError } from '@supabase/supabase-js'
import { supabase } from '@/lib/supabaseClient'

/**
 * Outcome of a permanent account-deletion request, as confirmed by the
 * server (`supabase/functions/delete-account`).
 *
 * The browser never deletes anything itself and never holds a privileged
 * key: it sends the user's own session token, and the Edge Function derives
 * the account from that token (any user id in the request is ignored).
 * "completed" is only ever returned when the server has confirmed it.
 */
export type AccountDeletionResult =
  | { status: 'completed' }
  /** The account holds an administrator role; nothing was deleted. */
  | { status: 'admin_role_present' }
  /** The session is missing or no longer valid; nothing was deleted. */
  | { status: 'unauthorized' }
  /**
   * The server stopped part-way or could not be reached.
   * - `data_not_deleted`: the account and its data are still in place.
   * - `account_not_closed`: app data was removed but the login still exists;
   *   retrying finishes the job.
   * - `unknown`: the outcome is not known (network, unavailable service).
   */
  | { status: 'failed'; stage: 'data_not_deleted' | 'account_not_closed' | 'unknown' }

const STAGE_BY_CODE: Record<string, 'data_not_deleted' | 'account_not_closed'> = {
  data_delete_failed: 'data_not_deleted',
  server_misconfigured: 'data_not_deleted',
  storage_delete_failed: 'account_not_closed',
  auth_delete_failed: 'account_not_closed',
}

async function readBody(response: unknown): Promise<{ status?: unknown; code?: unknown } | null> {
  if (!(response instanceof Response)) return null
  try {
    return (await response.json()) as { status?: unknown; code?: unknown }
  } catch {
    return null
  }
}

export async function requestAccountDeletion(): Promise<AccountDeletionResult> {
  let data: unknown
  let error: unknown
  try {
    ;({ data, error } = await supabase.functions.invoke('delete-account', { method: 'POST' }))
  } catch {
    return { status: 'failed', stage: 'unknown' }
  }

  if (!error) {
    const body = data as { status?: unknown } | null
    return body?.status === 'completed' ? { status: 'completed' } : { status: 'failed', stage: 'unknown' }
  }

  if (error instanceof FunctionsHttpError) {
    const response = error.context as unknown
    const httpStatus = response instanceof Response ? response.status : undefined
    const body = await readBody(response)
    if (httpStatus === 409 && body?.status === 'admin_role_present') return { status: 'admin_role_present' }
    if (httpStatus === 401) return { status: 'unauthorized' }
    if (typeof body?.code === 'string' && body.code in STAGE_BY_CODE) {
      return { status: 'failed', stage: STAGE_BY_CODE[body.code] }
    }
  }
  return { status: 'failed', stage: 'unknown' }
}
