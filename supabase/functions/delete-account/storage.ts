// SIRILA delete-account — Storage clean-up, independent of Deno and of the
// Supabase SDK so it can be unit-tested (storage.test.ts). index.ts adapts
// the real service-role Storage client to StorageApi.
//
// Two sources of user objects are cleaned, and both are re-checked before
// success is reported:
//   1. Every configured bucket, under the "{user_id}/" prefix (the path rule
//      the app's upload RPCs enforce, e.g. held migration 0034).
//   2. Every object the user owns in ANY bucket (storage.objects owner),
//      listed through the service_role-only RPC
//      account_deletion_storage_objects (0027b).
//
// Buckets are either REQUIRED (must exist; missing = failure) or OPTIONAL
// (may not exist yet, e.g. the Visual Insight bucket while 0034 is held; a
// genuine "bucket not found" is skipped). Any other bucket error — permission,
// configuration, network — stops the deletion so it can be retried; nothing
// is ever silently skipped because of an unexpected error.

export interface StorageErrorLike {
  message: string
  status?: number | string
  statusCode?: number | string
}

export interface StorageEntry {
  name: string
  /** null for folder placeholders. */
  id: string | null
}

export interface StorageApi {
  getBucket(bucket: string): Promise<{ error: StorageErrorLike | null }>
  list(
    bucket: string,
    prefix: string,
    options: { limit: number; offset: number },
  ): Promise<{ data: StorageEntry[] | null; error: StorageErrorLike | null }>
  remove(bucket: string, paths: string[]): Promise<{ error: StorageErrorLike | null }>
}

export interface OwnedObject {
  bucket_id: string
  object_name: string
}

export interface StorageDeletionConfig {
  requiredBuckets: string[]
  optionalBuckets: string[]
}

export type StorageFailure =
  | 'required_bucket_missing'
  | 'bucket_unavailable'
  | 'list_failed'
  | 'remove_failed'
  | 'owned_lookup_failed'
  | 'objects_remain'

export class StorageDeletionError extends Error {
  readonly code: StorageFailure
  constructor(code: StorageFailure) {
    super(code)
    this.name = 'StorageDeletionError'
    this.code = code
  }
}

const BUCKET_NAME = /^[a-z0-9][a-z0-9._-]{0,62}$/

/** Comma-separated bucket list; blanks dropped, duplicates removed, invalid names rejected. */
export function parseBucketList(value: string | undefined | null): string[] | null {
  const names = (value ?? '')
    .split(',')
    .map((name) => name.trim())
    .filter(Boolean)
  if (names.some((name) => !BUCKET_NAME.test(name))) return null
  return [...new Set(names)]
}

/**
 * True only for a genuine "bucket does not exist" answer: a 404 status (or
 * Storage's 404 statusCode) AND a "bucket not found" message. Anything else
 * (403, 400 invalid key, 5xx, network) is NOT treated as absent.
 */
export function isBucketNotFound(error: StorageErrorLike | null | undefined): boolean {
  if (!error) return false
  const is404 = String(error.status) === '404' || String(error.statusCode) === '404'
  return is404 && /bucket not found/i.test(error.message ?? '')
}

async function listAllPaths(api: StorageApi, bucket: string, prefix: string, pageSize: number): Promise<string[]> {
  const paths: string[] = []
  for (let offset = 0; ; offset += pageSize) {
    const { data, error } = await api.list(bucket, prefix, { limit: pageSize, offset })
    if (error) throw new StorageDeletionError('list_failed')
    const entries = data ?? []
    for (const entry of entries) {
      const path = `${prefix}/${entry.name}`
      if (entry.id === null) paths.push(...(await listAllPaths(api, bucket, path, pageSize)))
      else paths.push(path)
    }
    if (entries.length < pageSize) break
  }
  return paths
}

async function removeAll(api: StorageApi, bucket: string, paths: string[], pageSize: number): Promise<void> {
  for (let i = 0; i < paths.length; i += pageSize) {
    const { error } = await api.remove(bucket, paths.slice(i, i + pageSize))
    if (error) throw new StorageDeletionError('remove_failed')
  }
}

export interface StorageDeletionOptions {
  pageSize?: number
  maxPasses?: number
}

/**
 * Removes every Storage object of the user. Resolves only when both checks
 * find nothing left; otherwise throws StorageDeletionError (retry-safe).
 */
export async function removeUserStorageObjects(
  api: StorageApi,
  userId: string,
  config: StorageDeletionConfig,
  listOwnedObjects: () => Promise<OwnedObject[]>,
  options: StorageDeletionOptions = {},
): Promise<void> {
  const pageSize = options.pageSize ?? 1000
  const maxPasses = options.maxPasses ?? 50
  const required = new Set(config.requiredBuckets)
  const buckets = [...new Set([...config.requiredBuckets, ...config.optionalBuckets])]

  // 1. Configured buckets, "{user_id}/" prefix.
  for (const bucket of buckets) {
    const { error } = await api.getBucket(bucket)
    if (error) {
      if (!isBucketNotFound(error)) throw new StorageDeletionError('bucket_unavailable')
      if (required.has(bucket)) throw new StorageDeletionError('required_bucket_missing')
      continue // optional bucket that does not exist (yet)
    }
    let remaining = await listAllPaths(api, bucket, userId, pageSize)
    for (let pass = 0; remaining.length > 0 && pass < maxPasses; pass++) {
      await removeAll(api, bucket, remaining, pageSize)
      remaining = await listAllPaths(api, bucket, userId, pageSize)
    }
    if (remaining.length > 0) throw new StorageDeletionError('objects_remain')
  }

  // 2. Objects the user owns anywhere (any bucket, any path).
  const lookup = async () => {
    try {
      return await listOwnedObjects()
    } catch {
      throw new StorageDeletionError('owned_lookup_failed')
    }
  }
  let owned = await lookup()
  for (let pass = 0; owned.length > 0 && pass < maxPasses; pass++) {
    const byBucket = new Map<string, string[]>()
    for (const object of owned) {
      byBucket.set(object.bucket_id, [...(byBucket.get(object.bucket_id) ?? []), object.object_name])
    }
    for (const [bucket, names] of byBucket) await removeAll(api, bucket, names, pageSize)
    owned = await lookup()
  }
  if (owned.length > 0) throw new StorageDeletionError('objects_remain')
}
