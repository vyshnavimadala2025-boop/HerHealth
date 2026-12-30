import { describe, expect, it, vi } from 'vitest'
import {
  StorageDeletionError,
  isBucketNotFound,
  parseBucketList,
  removeUserStorageObjects,
  type OwnedObject,
  type StorageApi,
  type StorageErrorLike,
} from './storage'

const USER = '11111111-1111-4111-8111-111111111111'
const OTHER = '22222222-2222-4222-8222-222222222222'
const NOT_FOUND: StorageErrorLike = { message: 'Bucket not found', status: 400, statusCode: '404' }

/** In-memory Storage with failure injection. Objects: bucket -> set of paths. */
function fakeStorage(initial: Record<string, string[]>, opts: {
  bucketErrors?: Record<string, StorageErrorLike>
  listError?: StorageErrorLike
  removeError?: StorageErrorLike
  stuckPaths?: string[] // remove() reports success but these stay
  owner?: Record<string, string> // "bucket/path" -> owner id
} = {}) {
  const buckets = new Map(Object.entries(initial).map(([b, paths]) => [b, new Set(paths)]))
  const removeCalls: [string, string[]][] = []
  const api: StorageApi = {
    async getBucket(bucket) {
      if (opts.bucketErrors?.[bucket]) return { error: opts.bucketErrors[bucket] }
      return { error: buckets.has(bucket) ? null : NOT_FOUND }
    },
    async list(bucket, prefix, { limit, offset }) {
      if (opts.listError) return { data: null, error: opts.listError }
      const children = new Map<string, boolean>() // name -> isFolder
      for (const path of buckets.get(bucket) ?? []) {
        if (!path.startsWith(prefix + '/')) continue
        const rest = path.slice(prefix.length + 1)
        const [head, ...tail] = rest.split('/')
        children.set(head, (children.get(head) ?? false) || tail.length > 0)
      }
      const entries = [...children.entries()]
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([name, folder]) => ({ name, id: folder ? null : `id-${name}` }))
      return { data: entries.slice(offset, offset + limit), error: null }
    },
    async remove(bucket, paths) {
      removeCalls.push([bucket, paths])
      if (opts.removeError) return { error: opts.removeError }
      for (const path of paths) if (!opts.stuckPaths?.includes(`${bucket}/${path}`)) buckets.get(bucket)?.delete(path)
      return { error: null }
    },
  }
  const owned = async (): Promise<OwnedObject[]> => {
    const out: OwnedObject[] = []
    for (const [bucket, paths] of buckets) {
      for (const path of paths) if (opts.owner?.[`${bucket}/${path}`] === USER) out.push({ bucket_id: bucket, object_name: path })
    }
    return out
  }
  return { api, buckets, removeCalls, owned }
}

const none = async (): Promise<OwnedObject[]> => []

async function codeOf(promise: Promise<unknown>): Promise<string | null> {
  try {
    await promise
    return null
  } catch (error) {
    return error instanceof StorageDeletionError ? error.code : `other:${String(error)}`
  }
}

describe('isBucketNotFound', () => {
  it('true only for a 404 AND a "bucket not found" message', () => {
    expect(isBucketNotFound(NOT_FOUND)).toBe(true)
    expect(isBucketNotFound({ message: 'Bucket not found', status: 404 })).toBe(true)
    expect(isBucketNotFound({ message: 'Bucket not found', status: 403, statusCode: '403' })).toBe(false)
    expect(isBucketNotFound({ message: 'new row violates row-level security policy', status: 400, statusCode: '403' })).toBe(false)
    expect(isBucketNotFound({ message: 'Invalid Compact JWS', status: 400, statusCode: '403' })).toBe(false)
    expect(isBucketNotFound({ message: 'not found', status: 404 })).toBe(false)
    expect(isBucketNotFound({ message: 'internal', status: 500 })).toBe(false)
    expect(isBucketNotFound(null)).toBe(false)
  })
})

describe('parseBucketList', () => {
  it('parses, trims, de-duplicates and validates names', () => {
    expect(parseBucketList(undefined)).toEqual([])
    expect(parseBucketList('')).toEqual([])
    expect(parseBucketList(' a-bucket , b.bucket,a-bucket ')).toEqual(['a-bucket', 'b.bucket'])
    expect(parseBucketList('ok,Bad Name')).toBeNull()
    expect(parseBucketList('../x')).toBeNull()
  })
})

describe('removeUserStorageObjects', () => {
  it('removes nested folders across many pages and leaves other users alone', async () => {
    const mine = Array.from({ length: 23 }, (_, i) => `${USER}/f${String(i).padStart(2, '0')}.jpg`)
    const nested = [`${USER}/a/b/c.jpg`, `${USER}/a/d.jpg`, `${USER}/z/deep/er/x.png`]
    const { api, buckets } = fakeStorage({ imgs: [...mine, ...nested, `${OTHER}/keep.jpg`] })
    await removeUserStorageObjects(api, USER, { requiredBuckets: ['imgs'], optionalBuckets: [] }, none, { pageSize: 5 })
    expect([...buckets.get('imgs')!]).toEqual([`${OTHER}/keep.jpg`])
  })

  it('a second run (retry) on an already-clean user is a no-op success', async () => {
    const { api, removeCalls } = fakeStorage({ imgs: [`${OTHER}/keep.jpg`] })
    await removeUserStorageObjects(api, USER, { requiredBuckets: ['imgs'], optionalBuckets: [] }, none)
    expect(removeCalls).toEqual([])
  })

  it('an OPTIONAL bucket that genuinely does not exist is skipped', async () => {
    const { api } = fakeStorage({})
    await expect(
      removeUserStorageObjects(api, USER, { requiredBuckets: [], optionalBuckets: ['ai-visual-insight-images'] }, none),
    ).resolves.toBeUndefined()
  })

  it('a REQUIRED bucket that does not exist fails (required_bucket_missing)', async () => {
    const { api } = fakeStorage({})
    expect(await codeOf(removeUserStorageObjects(api, USER, { requiredBuckets: ['imgs'], optionalBuckets: [] }, none))).toBe(
      'required_bucket_missing',
    )
  })

  it.each([
    ['permission error', { message: 'Unauthorized', status: 403, statusCode: '403' }],
    ['invalid key', { message: 'Invalid Compact JWS', status: 400, statusCode: '403' }],
    ['server error', { message: 'Internal Server Error', status: 500, statusCode: '500' }],
    ['404 without the bucket message', { message: 'not found', status: 404 }],
  ])('an unexpected %s on an OPTIONAL bucket is never skipped (bucket_unavailable)', async (_name, error) => {
    const { api } = fakeStorage({ imgs: [] }, { bucketErrors: { imgs: error as StorageErrorLike } })
    expect(await codeOf(removeUserStorageObjects(api, USER, { requiredBuckets: [], optionalBuckets: ['imgs'] }, none))).toBe(
      'bucket_unavailable',
    )
  })

  it('a list error fails (list_failed)', async () => {
    const { api } = fakeStorage({ imgs: [`${USER}/a.jpg`] }, { listError: { message: 'boom', status: 500 } })
    expect(await codeOf(removeUserStorageObjects(api, USER, { requiredBuckets: ['imgs'], optionalBuckets: [] }, none))).toBe(
      'list_failed',
    )
  })

  it('a remove error fails (remove_failed)', async () => {
    const { api } = fakeStorage({ imgs: [`${USER}/a.jpg`] }, { removeError: { message: 'denied', status: 403 } })
    expect(await codeOf(removeUserStorageObjects(api, USER, { requiredBuckets: ['imgs'], optionalBuckets: [] }, none))).toBe(
      'remove_failed',
    )
  })

  it('never reports success while an object remains (remove "succeeds" but the object stays)', async () => {
    const { api, removeCalls } = fakeStorage({ imgs: [`${USER}/a.jpg`, `${USER}/b.jpg`] }, { stuckPaths: [`imgs/${USER}/b.jpg`] })
    expect(
      await codeOf(removeUserStorageObjects(api, USER, { requiredBuckets: ['imgs'], optionalBuckets: [] }, none, { maxPasses: 3 })),
    ).toBe('objects_remain')
    expect(removeCalls.length).toBe(3)
  })

  it('also removes objects the user owns in unconfigured buckets and outside the prefix', async () => {
    const { api, buckets, owned } = fakeStorage(
      { other: ['shared/u-upload.jpg', 'shared/admin.jpg'] },
      { owner: { 'other/shared/u-upload.jpg': USER, 'other/shared/admin.jpg': OTHER } },
    )
    await removeUserStorageObjects(api, USER, { requiredBuckets: [], optionalBuckets: [] }, owned)
    expect([...buckets.get('other')!]).toEqual(['shared/admin.jpg'])
  })

  it('an owned object that cannot be removed is reported (objects_remain)', async () => {
    const { api, owned } = fakeStorage(
      { other: ['x.jpg'] },
      { owner: { 'other/x.jpg': USER }, stuckPaths: ['other/x.jpg'] },
    )
    expect(await codeOf(removeUserStorageObjects(api, USER, { requiredBuckets: [], optionalBuckets: [] }, owned, { maxPasses: 2 }))).toBe(
      'objects_remain',
    )
  })

  it('an owned-object lookup failure fails (owned_lookup_failed)', async () => {
    const { api } = fakeStorage({})
    const failing = vi.fn(async () => {
      throw new Error('rpc down')
    })
    expect(await codeOf(removeUserStorageObjects(api, USER, { requiredBuckets: [], optionalBuckets: [] }, failing))).toBe(
      'owned_lookup_failed',
    )
  })
})
