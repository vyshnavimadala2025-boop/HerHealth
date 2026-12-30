import { describe, expect, it, vi } from 'vitest'
import { StorageDeletionError } from './storage'
import {
  AdminRolePresentError,
  bearerToken,
  computeSubjectHmac,
  handleDeleteAccount,
  isUsableSecret,
  normaliseAllowedOrigin,
  type BeginStatus,
  type DeleteAccountDeps,
} from './handler'

const USER = '11111111-1111-4111-8111-111111111111'
const OTHER = '22222222-2222-4222-8222-222222222222'
const SECRET = 'x'.repeat(40)
const APP_ORIGIN = 'https://app.sirila.test'

function makeDeps(overrides: Partial<DeleteAccountDeps> = {}) {
  const calls: string[] = []
  const deps: DeleteAccountDeps = {
    getVerifiedUserId: vi.fn(async (token: string) => (token === 'good-token' ? USER : null)),
    subjectFor: vi.fn(async (userId: string) => computeSubjectHmac(SECRET, userId)),
    begin: vi.fn(async (): Promise<BeginStatus> => {
      calls.push('begin')
      return 'requested'
    }),
    purge: vi.fn(async () => {
      calls.push('purge')
    }),
    removeStorageObjects: vi.fn(async () => {
      calls.push('storage')
    }),
    deleteAuthUser: vi.fn(async () => {
      calls.push('auth')
      return 'deleted' as const
    }),
    complete: vi.fn(async () => {
      calls.push('complete')
    }),
    fail: vi.fn(async (_subject: string, code: string) => {
      calls.push(`fail:${code}`)
    }),
    log: vi.fn(),
    allowedOrigin: APP_ORIGIN,
    ...overrides,
  }
  return { deps, calls }
}

function request(init: { method?: string; auth?: string | null; body?: unknown; origin?: string | null } = {}) {
  const headers = new Headers()
  if (init.auth !== null) headers.set('Authorization', init.auth ?? 'Bearer good-token')
  if (init.origin !== null && init.origin !== undefined) headers.set('Origin', init.origin)
  return new Request('http://localhost/functions/v1/delete-account', {
    method: init.method ?? 'POST',
    headers,
    body: init.body === undefined ? undefined : JSON.stringify(init.body),
  })
}

async function json(res: Response) {
  return JSON.parse(await res.text())
}

describe('delete-account handler — authentication', () => {
  it('rejects a request with no Authorization header', async () => {
    const { deps, calls } = makeDeps()
    const res = await handleDeleteAccount(request({ auth: null }), deps)
    expect(res.status).toBe(401)
    expect(await json(res)).toEqual({ status: 'unauthorized' })
    expect(calls).toEqual([])
  })

  it('rejects a non-Bearer Authorization header', async () => {
    const { deps, calls } = makeDeps()
    const res = await handleDeleteAccount(request({ auth: 'Basic abc' }), deps)
    expect(res.status).toBe(401)
    expect(calls).toEqual([])
  })

  it('rejects a token that Auth does not verify', async () => {
    const { deps, calls } = makeDeps()
    const res = await handleDeleteAccount(request({ auth: 'Bearer forged' }), deps)
    expect(res.status).toBe(401)
    expect(calls).toEqual([])
  })

  it('treats a verification exception as unauthenticated', async () => {
    const { deps, calls } = makeDeps({ getVerifiedUserId: vi.fn(async () => Promise.reject(new Error('network'))) })
    const res = await handleDeleteAccount(request(), deps)
    expect(res.status).toBe(401)
    expect(calls).toEqual([])
  })

  it('only POST is accepted; OPTIONS is a CORS preflight', async () => {
    const { deps } = makeDeps()
    expect((await handleDeleteAccount(request({ method: 'GET' }), deps)).status).toBe(405)
    const preflight = await handleDeleteAccount(request({ method: 'OPTIONS', origin: APP_ORIGIN }), deps)
    expect(preflight.status).toBe(204)
    expect(preflight.headers.get('Access-Control-Allow-Methods')).toContain('POST')
  })
})

describe('delete-account handler — CORS (exact configured origin)', () => {
  it('exact allowed origin: deletion proceeds and the response is readable by that origin', async () => {
    const { deps, calls } = makeDeps()
    const res = await handleDeleteAccount(request({ origin: APP_ORIGIN }), deps)
    expect(res.status).toBe(200)
    expect(res.headers.get('Access-Control-Allow-Origin')).toBe(APP_ORIGIN)
    expect(res.headers.get('Vary')).toBe('Origin')
    expect(calls).toEqual(['begin', 'purge', 'storage', 'auth', 'complete'])
  })

  it.each([
    ['a different origin', 'https://evil.example'],
    ['a lookalike suffix domain', 'https://app.sirila.test.evil.example'],
    ['a lookalike prefix domain', 'https://evilapp.sirila.test'],
    ['a subdomain of the allowed host', 'https://x.app.sirila.test'],
    ['http instead of https', 'http://app.sirila.test'],
    ['a different port', 'https://app.sirila.test:8443'],
    ['a trailing slash', 'https://app.sirila.test/'],
    ['different letter case', 'https://APP.sirila.test'],
    ['the literal "null" origin', 'null'],
    ['a wildcard', '*'],
  ])('rejects %s before authentication, revealing nothing', async (_name, origin) => {
    const { deps, calls } = makeDeps()
    const res = await handleDeleteAccount(request({ origin }), deps)
    expect(res.status).toBe(403)
    expect(await json(res)).toEqual({ status: 'origin_not_allowed' })
    expect(res.headers.get('Access-Control-Allow-Origin')).toBeNull()
    expect(res.headers.get('Vary')).toBe('Origin')
    expect(deps.getVerifiedUserId).not.toHaveBeenCalled()
    expect(calls).toEqual([])
    expect(vi.mocked(deps.log).mock.calls.map((c) => c[0])).toEqual(['origin_rejected'])
  })

  it('missing Origin (native / server client): still requires and uses the verified token', async () => {
    const { deps, calls } = makeDeps()
    const ok = await handleDeleteAccount(request({ origin: null }), deps)
    expect(ok.status).toBe(200)
    expect(ok.headers.get('Access-Control-Allow-Origin')).toBeNull()
    expect(ok.headers.get('Vary')).toBe('Origin')
    expect(calls).toEqual(['begin', 'purge', 'storage', 'auth', 'complete'])
    const { deps: deps2, calls: calls2 } = makeDeps()
    const noToken = await handleDeleteAccount(request({ origin: null, auth: null }), deps2)
    expect(noToken.status).toBe(401)
    expect(calls2).toEqual([])
  })

  it('OPTIONS from the allowed origin: 204 with the CORS grant, nothing runs', async () => {
    const { deps, calls } = makeDeps()
    const res = await handleDeleteAccount(request({ method: 'OPTIONS', origin: APP_ORIGIN, auth: null }), deps)
    expect(res.status).toBe(204)
    expect(res.headers.get('Access-Control-Allow-Origin')).toBe(APP_ORIGIN)
    expect(res.headers.get('Access-Control-Allow-Methods')).toBe('POST')
    expect(res.headers.get('Access-Control-Allow-Headers')).toContain('authorization')
    expect(res.headers.get('Vary')).toBe('Origin')
    expect(deps.getVerifiedUserId).not.toHaveBeenCalled()
    expect(calls).toEqual([])
  })

  it('OPTIONS from a disallowed origin: 403 without any CORS grant', async () => {
    const { deps, calls } = makeDeps()
    const res = await handleDeleteAccount(request({ method: 'OPTIONS', origin: 'https://evil.example', auth: null }), deps)
    expect(res.status).toBe(403)
    expect(res.headers.get('Access-Control-Allow-Origin')).toBeNull()
    expect(res.headers.get('Access-Control-Allow-Methods')).toBeNull()
    expect(calls).toEqual([])
  })

  it.each([
    ['missing', undefined],
    ['empty', ''],
    ['a wildcard', '*'],
    ['a list', 'https://a.example,https://b.example'],
    ['a path', 'https://app.sirila.test/app'],
    ['a trailing slash', 'https://app.sirila.test/'],
    ['plain http on a public host', 'http://app.sirila.test'],
    ['surrounding whitespace', ' https://app.sirila.test'],
    ['not a URL', 'app.sirila.test'],
  ])('origin configuration %s: fails closed (500), nothing runs, for every method', async (_name, allowedOrigin) => {
    for (const method of ['POST', 'OPTIONS']) {
      const { deps, calls } = makeDeps({ allowedOrigin })
      const res = await handleDeleteAccount(request({ method, origin: APP_ORIGIN }), deps)
      expect(res.status).toBe(500)
      expect(await json(res)).toEqual({ status: 'failed', code: 'server_misconfigured' })
      expect(res.headers.get('Access-Control-Allow-Origin')).toBeNull()
      expect(deps.getVerifiedUserId).not.toHaveBeenCalled()
      expect(calls).toEqual([])
    }
  })

  it('accepts a localhost http origin for local testing only', () => {
    expect(normaliseAllowedOrigin('http://localhost:5173')).toBe('http://localhost:5173')
    expect(normaliseAllowedOrigin('http://127.0.0.1:5173')).toBe('http://127.0.0.1:5173')
    expect(normaliseAllowedOrigin('https://app.sirila.test')).toBe('https://app.sirila.test')
  })

  it('an allowed origin does not bypass authentication', async () => {
    const { deps, calls } = makeDeps()
    const res = await handleDeleteAccount(request({ origin: APP_ORIGIN, auth: 'Bearer forged' }), deps)
    expect(res.status).toBe(401)
    expect(res.headers.get('Access-Control-Allow-Origin')).toBe(APP_ORIGIN)
    expect(calls).toEqual([])
  })
})

describe('delete-account handler — identity comes only from the verified token', () => {
  it('ignores a client-supplied user id in the body', async () => {
    const { deps } = makeDeps()
    const res = await handleDeleteAccount(request({ body: { userId: OTHER, user_id: OTHER } }), deps)
    expect(res.status).toBe(200)
    for (const fn of [deps.begin, deps.purge, deps.removeStorageObjects, deps.deleteAuthUser]) {
      expect(vi.mocked(fn).mock.calls.every((args) => args[0] === USER)).toBe(true)
    }
    expect(JSON.stringify(vi.mocked(deps.deleteAuthUser).mock.calls)).not.toContain(OTHER)
  })

  it('the log subject is an HMAC, not the raw user id', async () => {
    const { deps } = makeDeps()
    await handleDeleteAccount(request(), deps)
    const subject = vi.mocked(deps.begin).mock.calls[0][1]
    expect(subject).toMatch(/^[0-9a-f]{64}$/)
    expect(subject).not.toContain(USER.replace(/-/g, ''))
  })
})

describe('delete-account handler — happy path and ordering', () => {
  it('deletes data before storage, storage before the auth account, then completes', async () => {
    const { deps, calls } = makeDeps()
    const res = await handleDeleteAccount(request(), deps)
    expect(res.status).toBe(200)
    expect(await json(res)).toEqual({ status: 'completed' })
    expect(calls).toEqual(['begin', 'purge', 'storage', 'auth', 'complete'])
  })

  it('a retry after the account is already gone still completes', async () => {
    const { deps, calls } = makeDeps({
      begin: vi.fn(async (): Promise<BeginStatus> => 'data_deleted'),
      deleteAuthUser: vi.fn(async () => 'not_found' as const),
    })
    const res = await handleDeleteAccount(request(), deps)
    expect(res.status).toBe(200)
    expect(calls).toContain('complete')
  })
})

describe('delete-account handler — administrators', () => {
  it('refuses an admin account before anything is deleted', async () => {
    const { deps, calls } = makeDeps({ begin: vi.fn(async (): Promise<BeginStatus> => 'blocked_admin') })
    const res = await handleDeleteAccount(request(), deps)
    expect(res.status).toBe(409)
    expect(await json(res)).toEqual({ status: 'admin_role_present' })
    expect(calls).toEqual([])
  })

  it('refuses if the account became an admin between begin and purge', async () => {
    const { deps, calls } = makeDeps({
      purge: vi.fn(async () => {
        throw new AdminRolePresentError()
      }),
    })
    const res = await handleDeleteAccount(request(), deps)
    expect(res.status).toBe(409)
    expect(calls).toEqual(['begin'])
  })
})

describe('delete-account handler — partial failures are recorded and retryable', () => {
  it.each([
    ['purge', 'data_delete_failed', ['begin', 'fail:data_delete_failed']],
    ['removeStorageObjects', 'storage_delete_failed', ['begin', 'purge', 'fail:storage_delete_failed']],
    ['deleteAuthUser', 'auth_delete_failed', ['begin', 'purge', 'storage', 'fail:auth_delete_failed']],
  ] as const)('%s failure -> 500 %s, nothing after it runs', async (step, code, expected) => {
    const { deps, calls } = makeDeps()
    vi.mocked(deps[step]).mockImplementation(async () => {
      throw new Error('internal detail with user content')
    })
    const res = await handleDeleteAccount(request(), deps)
    expect(res.status).toBe(500)
    const body = await json(res)
    expect(body).toEqual({ status: 'failed', code })
    expect(JSON.stringify(body)).not.toContain('internal detail')
    expect(calls).toEqual(expected)
  })

  it('a storage failure logs its code (no identifiers) and stops before Auth deletion', async () => {
    const { deps, calls } = makeDeps({
      removeStorageObjects: vi.fn(async () => {
        throw new StorageDeletionError('required_bucket_missing')
      }),
    })
    const res = await handleDeleteAccount(request(), deps)
    expect(res.status).toBe(500)
    expect(await json(res)).toEqual({ status: 'failed', code: 'storage_delete_failed' })
    expect(vi.mocked(deps.log).mock.calls.map((c) => c[0])).toEqual(['storage_required_bucket_missing', 'storage_delete_failed'])
    expect(deps.deleteAuthUser).not.toHaveBeenCalled()
    expect(calls).toEqual(['begin', 'purge', 'fail:storage_delete_failed'])
  })

  it('removeStorageObjects receives the verified user id and the HMAC subject', async () => {
    const { deps } = makeDeps()
    await handleDeleteAccount(request(), deps)
    expect(vi.mocked(deps.removeStorageObjects).mock.calls[0]).toEqual([USER, await computeSubjectHmac(SECRET, USER)])
  })

  it('a failure to update the log after the account is gone still reports completion', async () => {
    const { deps } = makeDeps({
      complete: vi.fn(async () => {
        throw new Error('db down')
      }),
    })
    const res = await handleDeleteAccount(request(), deps)
    expect(res.status).toBe(200)
    expect(vi.mocked(deps.log).mock.calls.map((c) => c[0])).toContain('complete_mark_failed')
  })

  it('logs codes only — never the user id or token', async () => {
    const { deps } = makeDeps({
      deleteAuthUser: vi.fn(async () => {
        throw new Error('boom')
      }),
    })
    await handleDeleteAccount(request(), deps)
    const logged = JSON.stringify(vi.mocked(deps.log).mock.calls)
    expect(logged).not.toContain(USER)
    expect(logged).not.toContain('good-token')
  })

  it.each([
    ['success', {}],
    ['admin', { begin: vi.fn(async (): Promise<BeginStatus> => 'blocked_admin') }],
    ['purge failure', { purge: vi.fn(async () => { throw new Error('db') }) }],
    ['storage failure', { removeStorageObjects: vi.fn(async () => { throw new Error('st') }) }],
    ['auth failure', { deleteAuthUser: vi.fn(async () => { throw new Error('au') }) }],
  ] as const)('the HMAC identifier never appears in logs or the response (%s)', async (_name, overrides) => {
    const { deps } = makeDeps(overrides as Partial<DeleteAccountDeps>)
    const subject = await computeSubjectHmac(SECRET, USER)
    const res = await handleDeleteAccount(request(), deps)
    const text = await res.text()
    expect(text).not.toContain(subject)
    expect(JSON.stringify(vi.mocked(deps.log).mock.calls)).not.toContain(subject)
    expect([...res.headers.values()].join(' ')).not.toContain(subject)
  })
})

describe('helpers', () => {
  it('bearerToken parses only a well-formed Bearer header', () => {
    const r = (h: string) => new Request('http://x', { headers: { Authorization: h } })
    expect(bearerToken(r('Bearer abc.def'))).toBe('abc.def')
    expect(bearerToken(r('bearer abc'))).toBe('abc')
    expect(bearerToken(r('Bearer'))).toBeNull()
    expect(bearerToken(r('Token abc'))).toBeNull()
  })

  it('HMAC is deterministic per secret and differs across secrets', async () => {
    const a = await computeSubjectHmac(SECRET, USER)
    expect(a).toBe(await computeSubjectHmac(SECRET, USER))
    expect(a).not.toBe(await computeSubjectHmac('y'.repeat(40), USER))
    expect(a).not.toBe(await computeSubjectHmac(SECRET, OTHER))
  })

  it('HMAC matches a known RFC 4231-style vector (Web Crypto, SHA-256)', async () => {
    // RFC 4231 test case 2: key "Jefe", data "what do ya want for nothing?"
    expect(await computeSubjectHmac('Jefe', 'what do ya want for nothing?')).toBe(
      '5bdcc146bf60754e6a042426089575c75a003f089d2739839dec58b964ec3843',
    )
  })

  it('rejects short or missing secrets', () => {
    expect(isUsableSecret(undefined)).toBe(false)
    expect(isUsableSecret('short')).toBe(false)
    expect(isUsableSecret(SECRET)).toBe(true)
  })
})
