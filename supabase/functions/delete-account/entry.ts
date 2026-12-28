// SIRILA delete-account — the deployed request entry point.
//
// index.ts is only: read Deno.env, create the real Supabase client, and
// Deno.serve(createDeleteAccountEntry(...)). Everything a request goes
// through lives here, so index.test.ts (which loads the real index.ts) exercises the same code path the Edge
// Runtime runs (with the Supabase SDK replaced by a recording fake).
//
// Request flow (every method, in this order):
//   1. corsGate (handler.ts): origin configuration, exact Origin match,
//      OPTIONS preflight. A preflight is answered here and never reaches
//      authentication, the admin client or any deletion step.
//   2. Server configuration (URL, service-role key, HMAC secret, buckets):
//      missing or malformed -> 500 server_misconfigured, nothing runs.
//   3. handleAuthorised (handler.ts): POST only, verified token, admin rule,
//      purge -> Storage -> Auth deletion -> complete.

import {
  AdminRolePresentError,
  computeSubjectHmac,
  corsGate,
  handleAuthorised,
  isUsableSecret,
  type BeginStatus,
  type DeleteAccountDeps,
} from './handler.ts'
import { parseBucketList, removeUserStorageObjects, type OwnedObject, type StorageApi } from './storage.ts'

export const DEFAULT_OPTIONAL_STORAGE_BUCKETS = 'ai-visual-insight-images'

/** The environment variables this function reads (values are never logged). */
export interface DeleteAccountEnv {
  SUPABASE_URL?: string
  SUPABASE_SERVICE_ROLE_KEY?: string
  ACCOUNT_DELETION_HMAC_SECRET?: string
  ACCOUNT_DELETION_ALLOWED_ORIGIN?: string
  ACCOUNT_DELETION_STORAGE_BUCKETS?: string
  ACCOUNT_DELETION_OPTIONAL_STORAGE_BUCKETS?: string
}

type SdkError = { message?: string; status?: number | string; statusCode?: number | string; hint?: string } | null

/** The subset of the service-role Supabase client this function uses. */
export interface AdminClient {
  auth: {
    getUser(token: string): PromiseLike<{ data: { user: { id: string } | null }; error: SdkError }>
    admin: { deleteUser(userId: string): PromiseLike<{ error: SdkError }> }
  }
  rpc(fn: string, args: Record<string, unknown>): PromiseLike<{ data: unknown; error: SdkError }>
  storage: {
    getBucket(bucket: string): PromiseLike<{ error: SdkError }>
    from(bucket: string): {
      list(
        prefix: string,
        options: { limit: number; offset: number },
      ): PromiseLike<{ data: { name: string; id?: string | null }[] | null; error: SdkError }>
      remove(paths: string[]): PromiseLike<{ error: SdkError }>
    }
  }
}

export type CreateAdminClient = (url: string, serviceRoleKey: string) => AdminClient

function log(event: string) {
  console.log(JSON.stringify({ fn: 'delete-account', event }))
}

function storageError(error: NonNullable<SdkError>) {
  return { message: error.message ?? '', status: error.status, statusCode: error.statusCode }
}

export function createDeleteAccountEntry(
  env: DeleteAccountEnv,
  createAdminClient: CreateAdminClient,
): (req: Request) => Promise<Response> {
  const url = env.SUPABASE_URL
  const serviceRoleKey = env.SUPABASE_SERVICE_ROLE_KEY
  const hmacSecret = env.ACCOUNT_DELETION_HMAC_SECRET
  const requiredBuckets = parseBucketList(env.ACCOUNT_DELETION_STORAGE_BUCKETS)
  const optionalBuckets = parseBucketList(
    env.ACCOUNT_DELETION_OPTIONAL_STORAGE_BUCKETS ?? DEFAULT_OPTIONAL_STORAGE_BUCKETS,
  )

  let deps: DeleteAccountDeps | null = null

  return async (req: Request): Promise<Response> => {
    const gate = corsGate(req, env.ACCOUNT_DELETION_ALLOWED_ORIGIN, log)
    if (gate.done) return gate.response

    if (!url || !serviceRoleKey || !isUsableSecret(hmacSecret) || !requiredBuckets || !optionalBuckets) {
      // Fails closed: without the secret no anonymous log id can be made.
      log('server_misconfigured')
      return gate.respond({ status: 'failed', code: 'server_misconfigured' }, 500)
    }

    deps ??= buildDeps(createAdminClient(url, serviceRoleKey), hmacSecret, requiredBuckets, optionalBuckets, env)
    return handleAuthorised(req, deps, gate.respond)
  }
}

function buildDeps(
  admin: AdminClient,
  hmacSecret: string,
  requiredBuckets: string[],
  optionalBuckets: string[],
  env: DeleteAccountEnv,
): DeleteAccountDeps {
  const storageApi: StorageApi = {
    async getBucket(bucket) {
      const { error } = await admin.storage.getBucket(bucket)
      return { error: error ? storageError(error) : null }
    },
    async list(bucket, prefix, options) {
      const { data, error } = await admin.storage.from(bucket).list(prefix, options)
      return {
        data: data ? data.map((entry) => ({ name: entry.name, id: entry.id ?? null })) : null,
        error: error ? storageError(error) : null,
      }
    },
    async remove(bucket, paths) {
      const { error } = await admin.storage.from(bucket).remove(paths)
      return { error: error ? storageError(error) : null }
    },
  }

  return {
    async getVerifiedUserId(token) {
      const { data, error } = await admin.auth.getUser(token)
      if (error || !data.user) return null
      return data.user.id
    },
    subjectFor: (userId) => computeSubjectHmac(hmacSecret, userId),
    async begin(userId, subject) {
      const { data, error } = await admin.rpc('account_deletion_begin', { p_user_id: userId, p_subject_hmac: subject })
      if (error) throw new Error('begin_failed')
      return data as BeginStatus
    },
    async purge(userId, subject) {
      const { error } = await admin.rpc('account_deletion_purge', { p_user_id: userId, p_subject_hmac: subject })
      if (error?.hint === 'admin_role_present') throw new AdminRolePresentError()
      if (error) throw new Error('purge_failed')
    },
    async removeStorageObjects(userId, subject) {
      await removeUserStorageObjects(storageApi, userId, { requiredBuckets, optionalBuckets }, async () => {
        const { data, error } = await admin.rpc('account_deletion_storage_objects', {
          p_user_id: userId,
          p_subject_hmac: subject,
        })
        if (error) throw new Error('owned_lookup_failed')
        return (data ?? []) as OwnedObject[]
      })
    },
    async deleteAuthUser(userId) {
      const { error } = await admin.auth.admin.deleteUser(userId)
      if (!error) return 'deleted'
      if (error.status === 404) return 'not_found'
      throw new Error('auth_delete_failed')
    },
    async complete(userId, subject) {
      const { error } = await admin.rpc('account_deletion_complete', { p_user_id: userId, p_subject_hmac: subject })
      if (error) throw new Error('complete_failed')
    },
    async fail(subject, code) {
      const { error } = await admin.rpc('account_deletion_fail', { p_subject_hmac: subject, p_error_code: code })
      if (error) throw new Error('fail_failed')
    },
    log,
    allowedOrigin: env.ACCOUNT_DELETION_ALLOWED_ORIGIN,
  }
}
