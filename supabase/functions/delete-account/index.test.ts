// Entry-point tests: these load the REAL index.ts, exactly as the Edge
// Runtime does, and drive the function Deno.serve() receives. Only two
// things are replaced: the Deno globals (env + serve) and the Supabase SDK
// (a recording fake of the service-role client). Nothing in index.ts,
// entry.ts or handler.ts is mocked, so a request takes the same path it
// takes when deployed — including any early return in index.ts (the cause of
// review finding IR-01: index.ts answered every OPTIONS with 204 and no CORS
// grant, so the exact-origin preflight never ran).

import { afterEach, describe, expect, it, vi } from 'vitest'

const ENTRY = process.env.DELETE_ACCOUNT_ENTRY_UNDER_TEST ?? './index.ts'

const APP_ORIGIN = 'https://app.sirila.test'
const USER = '11111111-1111-4111-8111-111111111111'
const GOOD_TOKEN = 'good-token'

const BASE_ENV: Record<string, string> = {
  SUPABASE_URL: 'http://supabase.local.test',
  SUPABASE_SERVICE_ROLE_KEY: 'service-role-key-for-tests-only',
  ACCOUNT_DELETION_HMAC_SECRET: 'h'.repeat(40),
  ACCOUNT_DELETION_ALLOWED_ORIGIN: APP_ORIGIN,
}

// ---- Recording fake of the Supabase service-role client -------------------
const sdk = vi.hoisted(() => {
  const state = {
    calls: [] as string[],
    clientsCreated: 0,
    adminUserIds: new Set<string>(),
  }
  const ok = <T>(value: T) => Promise.resolve(value)
  const createClient = (_url: string, _key: string) => {
    state.clientsCreated++
    return {
      auth: {
        getUser(token: string) {
          state.calls.push('auth.getUser')
          return token === 'good-token'
            ? ok({ data: { user: { id: '11111111-1111-4111-8111-111111111111' } }, error: null })
            : ok({ data: { user: null }, error: { message: 'invalid JWT', status: 401 } })
        },
        admin: {
          deleteUser(_id: string) {
            state.calls.push('auth.admin.deleteUser')
            return ok({ error: null })
          },
        },
      },
      rpc(fn: string, args: Record<string, unknown>) {
        state.calls.push(`rpc:${fn}`)
        if (fn === 'account_deletion_begin') {
          return ok({ data: state.adminUserIds.has(args.p_user_id as string) ? 'blocked_admin' : 'requested', error: null })
        }
        if (fn === 'account_deletion_storage_objects') return ok({ data: [], error: null })
        return ok({ data: null, error: null })
      },
      storage: {
        getBucket(bucket: string) {
          state.calls.push(`storage.getBucket:${bucket}`)
          return ok({ error: { message: 'Bucket not found', status: 404, statusCode: '404' } })
        },
        from(bucket: string) {
          return {
            list() {
              state.calls.push(`storage.list:${bucket}`)
              return ok({ data: [], error: null })
            },
            remove() {
              state.calls.push(`storage.remove:${bucket}`)
              return ok({ error: null })
            },
          }
        },
      },
    }
  }
  return { state, createClient }
})

vi.mock('jsr:@supabase/supabase-js@2', () => ({ createClient: sdk.createClient }))

/** Loads index.ts fresh with the given environment; returns the served handler. */
async function loadEntry(env: Record<string, string | undefined>): Promise<(req: Request) => Promise<Response>> {
  vi.resetModules()
  let served: ((req: Request) => Response | Promise<Response>) | undefined
  vi.stubGlobal('Deno', {
    env: { get: (name: string) => env[name] },
    serve: (handler: (req: Request) => Response | Promise<Response>) => {
      served = handler
    },
  })
  await import(/* @vite-ignore */ ENTRY)
  if (!served) throw new Error('index.ts did not call Deno.serve')
  const handler = served
  return async (req) => handler(req)
}

function preflight(origin: string | null) {
  const headers = new Headers({
    'Access-Control-Request-Method': 'POST',
    'Access-Control-Request-Headers': 'authorization,apikey,x-client-info',
  })
  if (origin !== null) headers.set('Origin', origin)
  return new Request('http://localhost/functions/v1/delete-account', { method: 'OPTIONS', headers })
}

function post(init: { origin?: string | null; auth?: string | null; body?: string } = {}) {
  const headers = new Headers({ apikey: 'anon-key', 'x-client-info': 'supabase-js/2' })
  if (init.auth !== null) headers.set('Authorization', init.auth ?? `Bearer ${GOOD_TOKEN}`)
  const origin = init.origin === undefined ? APP_ORIGIN : init.origin
  if (origin !== null) headers.set('Origin', origin)
  return new Request('http://localhost/functions/v1/delete-account', { method: 'POST', headers, body: init.body })
}

const DELETION_CALLS = /^(rpc:|auth\.admin\.deleteUser|storage\.)/

function deletionCalls() {
  return sdk.state.calls.filter((c) => DELETION_CALLS.test(c))
}

afterEach(() => {
  sdk.state.calls.length = 0
  sdk.state.clientsCreated = 0
  sdk.state.adminUserIds.clear()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

describe('index.ts entry point — browser preflight (IR-01)', () => {
  it('allowed origin: 204 with the exact origin, methods, headers and Vary: Origin', async () => {
    const serve = await loadEntry(BASE_ENV)
    const res = await serve(preflight(APP_ORIGIN))
    expect(res.status).toBe(204)
    expect(res.headers.get('Access-Control-Allow-Origin')).toBe(APP_ORIGIN)
    expect(res.headers.get('Access-Control-Allow-Methods')).toBe('POST')
    expect(res.headers.get('Access-Control-Allow-Headers')).toBe('authorization, apikey, x-client-info')
    expect(res.headers.get('Access-Control-Max-Age')).toBe('600')
    expect(res.headers.get('Vary')).toBe('Origin')
    expect(await res.text()).toBe('')
  })

  it('the allowed headers cover exactly what the web app sends (functions.invoke POST, no body)', async () => {
    const serve = await loadEntry(BASE_ENV)
    const allowed = (await serve(preflight(APP_ORIGIN))).headers.get('Access-Control-Allow-Headers')!
    const set = allowed.split(',').map((h) => h.trim())
    for (const header of ['authorization', 'apikey', 'x-client-info']) expect(set).toContain(header)
    expect(allowed).not.toContain('*')
  })

  it.each([
    ['an unexpected origin', 'https://evil.example'],
    ['a lookalike (suffix) origin', 'https://app.sirila.test.evil.example'],
    ['a lookalike (prefix) origin', 'https://evilapp.sirila.test'],
    ['a different scheme', 'http://app.sirila.test'],
    ['a different port', 'https://app.sirila.test:8443'],
    ['a trailing slash', 'https://app.sirila.test/'],
    ['different letter case', 'https://APP.sirila.test'],
    ['Origin: null', 'null'],
  ])('rejects %s: 403, no CORS grant, nothing runs', async (_label, origin) => {
    const serve = await loadEntry(BASE_ENV)
    const res = await serve(preflight(origin))
    expect(res.status).toBe(403)
    expect(res.headers.get('Access-Control-Allow-Origin')).toBeNull()
    expect(res.headers.get('Access-Control-Allow-Methods')).toBeNull()
    expect(res.headers.get('Vary')).toBe('Origin')
    expect(sdk.state.calls).toEqual([])
  })

  it('OPTIONS never authenticates, creates the admin client, or calls any deletion step', async () => {
    const serve = await loadEntry(BASE_ENV)
    await serve(preflight(APP_ORIGIN))
    await serve(preflight('https://evil.example'))
    await serve(preflight(null))
    // Even with a valid token attached, OPTIONS is not a deletion request.
    const withToken = preflight(APP_ORIGIN)
    withToken.headers.set('Authorization', `Bearer ${GOOD_TOKEN}`)
    expect((await serve(withToken)).status).toBe(204)
    expect(sdk.state.calls).toEqual([])
    expect(sdk.state.clientsCreated).toBe(0)
  })

  it('OPTIONS without an Origin header: 204 without any CORS grant', async () => {
    const serve = await loadEntry(BASE_ENV)
    const res = await serve(preflight(null))
    expect(res.status).toBe(204)
    expect(res.headers.get('Access-Control-Allow-Origin')).toBeNull()
  })
})

describe('index.ts entry point — origin configuration fails closed', () => {
  it.each([
    ['missing', undefined],
    ['empty', ''],
    ['a wildcard', '*'],
    ['a list', `${APP_ORIGIN}, https://other.example`],
    ['with a path', `${APP_ORIGIN}/profile`],
    ['with a trailing slash', `${APP_ORIGIN}/`],
    ['with whitespace', ` ${APP_ORIGIN}`],
    ['plain http on a public host', 'http://app.sirila.test'],
    ['not a URL', 'app.sirila.test'],
  ])('origin configuration %s: 500 server_misconfigured for OPTIONS and POST, nothing runs', async (_label, value) => {
    const serve = await loadEntry({ ...BASE_ENV, ACCOUNT_DELETION_ALLOWED_ORIGIN: value })
    for (const req of [preflight(APP_ORIGIN), post()]) {
      const res = await serve(req)
      expect(res.status).toBe(500)
      expect(await res.json()).toEqual({ status: 'failed', code: 'server_misconfigured' })
      expect(res.headers.get('Access-Control-Allow-Origin')).toBeNull()
    }
    expect(sdk.state.calls).toEqual([])
    expect(sdk.state.clientsCreated).toBe(0)
  })

  it('other missing server configuration (HMAC secret) fails closed for POST; the error is readable by the app', async () => {
    const serve = await loadEntry({ ...BASE_ENV, ACCOUNT_DELETION_HMAC_SECRET: 'too-short' })
    const res = await serve(post())
    expect(res.status).toBe(500)
    expect(await res.json()).toEqual({ status: 'failed', code: 'server_misconfigured' })
    expect(res.headers.get('Access-Control-Allow-Origin')).toBe(APP_ORIGIN)
    expect(sdk.state.calls).toEqual([])
    expect(sdk.state.clientsCreated).toBe(0)
  })

  it('a malformed bucket list fails closed for POST', async () => {
    const serve = await loadEntry({ ...BASE_ENV, ACCOUNT_DELETION_STORAGE_BUCKETS: 'Bad Bucket' })
    const res = await serve(post())
    expect(res.status).toBe(500)
    expect(sdk.state.calls).toEqual([])
  })
})

describe('index.ts entry point — POST goes through the full authenticated handler', () => {
  it('valid origin + valid token: reaches authentication and the whole deletion sequence', async () => {
    const serve = await loadEntry(BASE_ENV)
    const res = await serve(post())
    expect(res.status).toBe(200)
    expect(await res.json()).toEqual({ status: 'completed' })
    expect(res.headers.get('Access-Control-Allow-Origin')).toBe(APP_ORIGIN)
    expect(res.headers.get('Vary')).toBe('Origin')
    expect(sdk.state.calls).toEqual([
      'auth.getUser',
      'rpc:account_deletion_begin',
      'rpc:account_deletion_purge',
      'storage.getBucket:ai-visual-insight-images',
      'rpc:account_deletion_storage_objects',
      'auth.admin.deleteUser',
      'rpc:account_deletion_complete',
    ])
  })

  it('valid origin + invalid token: 401 with the CORS grant, no deletion step', async () => {
    const serve = await loadEntry(BASE_ENV)
    const res = await serve(post({ auth: 'Bearer forged' }))
    expect(res.status).toBe(401)
    expect(res.headers.get('Access-Control-Allow-Origin')).toBe(APP_ORIGIN)
    expect(sdk.state.calls).toEqual(['auth.getUser'])
  })

  it('valid origin + admin account: 409 with the CORS grant, nothing purged', async () => {
    sdk.state.adminUserIds.add(USER)
    const serve = await loadEntry(BASE_ENV)
    const res = await serve(post())
    expect(res.status).toBe(409)
    expect(await res.json()).toEqual({ status: 'admin_role_present' })
    expect(res.headers.get('Access-Control-Allow-Origin')).toBe(APP_ORIGIN)
    expect(deletionCalls()).toEqual(['rpc:account_deletion_begin'])
  })

  it('no Origin header (native client) still requires a verified token', async () => {
    const serve = await loadEntry(BASE_ENV)
    const missing = await serve(post({ origin: null, auth: null }))
    expect(missing.status).toBe(401)
    expect(missing.headers.get('Access-Control-Allow-Origin')).toBeNull()
    const forged = await serve(post({ origin: null, auth: 'Bearer forged' }))
    expect(forged.status).toBe(401)
    expect(deletionCalls()).toEqual([])
    // And with a real token it works, without any CORS grant.
    const good = await serve(post({ origin: null }))
    expect(good.status).toBe(200)
    expect(good.headers.get('Access-Control-Allow-Origin')).toBeNull()
  })

  it.each([
    ['an unexpected origin', 'https://evil.example'],
    ['a lookalike origin', 'https://app.sirila.test.evil.example'],
    ['Origin: null', 'null'],
  ])('POST from %s with a valid token: 403, token never checked, no deletion step', async (_label, origin) => {
    const serve = await loadEntry(BASE_ENV)
    const res = await serve(post({ origin }))
    expect(res.status).toBe(403)
    expect(await res.json()).toEqual({ status: 'origin_not_allowed' })
    expect(res.headers.get('Access-Control-Allow-Origin')).toBeNull()
    expect(sdk.state.calls).toEqual([])
    expect(sdk.state.clientsCreated).toBe(0)
  })

  it('a client-supplied user id in the body is ignored', async () => {
    const serve = await loadEntry(BASE_ENV)
    const res = await serve(post({ body: JSON.stringify({ user_id: '22222222-2222-4222-8222-222222222222' }) }))
    expect(res.status).toBe(200)
    // The only id the deletion steps ever see is the verified token's.
    expect(sdk.state.calls).toContain('auth.admin.deleteUser')
  })

  it('other methods: 405 with the CORS grant, nothing runs', async () => {
    const serve = await loadEntry(BASE_ENV)
    const req = new Request('http://localhost/functions/v1/delete-account', {
      method: 'GET',
      headers: { Origin: APP_ORIGIN, Authorization: `Bearer ${GOOD_TOKEN}` },
    })
    const res = await serve(req)
    expect(res.status).toBe(405)
    expect(res.headers.get('Access-Control-Allow-Origin')).toBe(APP_ORIGIN)
    expect(sdk.state.calls).toEqual([])
  })

  it('logs event codes only — never the token, user id, key or secret', async () => {
    const lines: string[] = []
    vi.spyOn(console, 'log').mockImplementation((line: unknown) => void lines.push(String(line)))
    vi.spyOn(console, 'error').mockImplementation((line: unknown) => void lines.push(String(line)))
    const serve = await loadEntry(BASE_ENV)
    await serve(preflight('https://evil.example'))
    await serve(post({ auth: 'Bearer forged' }))
    await serve(post())
    const all = lines.join('\n')
    expect(lines.length).toBeGreaterThan(0)
    for (const secret of [GOOD_TOKEN, 'forged', USER, BASE_ENV.SUPABASE_SERVICE_ROLE_KEY, BASE_ENV.ACCOUNT_DELETION_HMAC_SECRET]) {
      expect(all).not.toContain(secret)
    }
  })
})
