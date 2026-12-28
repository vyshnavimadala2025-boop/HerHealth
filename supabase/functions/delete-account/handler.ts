// SIRILA delete-account — request handling, independent of Deno and of the
// Supabase SDK so it can be unit-tested (handler.test.ts) with injected
// fakes. index.ts wires in the real clients.
//
// TRUST BOUNDARY
// - The account to delete is derived ONLY from the verified access token
//   (deps.getVerifiedUserId). The request body is never read, so a
//   client-supplied user id cannot influence anything.
// - Privileged work (service-role RPCs, Storage, Auth admin) happens only
//   inside deps, which index.ts builds from server-side env vars.
// - Responses carry a status and a short code only — never a user id,
//   email, row counts, database error text or wellness content.
// - CORS is NOT authentication. It only decides which browser origin may
//   read responses. A browser request from any other origin is refused
//   before the token is even looked at; requests without an Origin header
//   (native/mobile clients, server tools) still need a verified token.

import { StorageDeletionError } from './storage.ts'

export type BeginStatus = 'requested' | 'data_deleted' | 'completed' | 'failed' | 'blocked_admin'
export type FailureCode = 'data_delete_failed' | 'storage_delete_failed' | 'auth_delete_failed'

export interface DeleteAccountDeps {
  /** Verifies the access token with Supabase Auth; returns the user id or null. */
  getVerifiedUserId(accessToken: string): Promise<string | null>
  /** HMAC-SHA256(server secret, user id), lowercase hex. */
  subjectFor(userId: string): Promise<string>
  begin(userId: string, subject: string): Promise<BeginStatus>
  /** Throws an error with code 'admin_role_present' if the account became an admin. */
  purge(userId: string, subject: string): Promise<void>
  /** Throws (ideally a StorageDeletionError) unless no user object remains. */
  removeStorageObjects(userId: string, subject: string): Promise<void>
  /** Resolves 'not_found' when the account is already gone (a retry). */
  deleteAuthUser(userId: string): Promise<'deleted' | 'not_found'>
  complete(userId: string, subject: string): Promise<void>
  fail(subject: string, code: FailureCode): Promise<void>
  /** Operational log line. Receives codes only, never identifiers or content. */
  log(event: string): void
  /** The single browser origin allowed to call this function (exact match). */
  allowedOrigin: string | undefined
}

export class AdminRolePresentError extends Error {
  constructor() {
    super('admin_role_present')
    this.name = 'AdminRolePresentError'
  }
}

// Exactly what the web app's request needs: supabase.functions.invoke(
// 'delete-account', { method: 'POST' }) with no body sends Authorization,
// apikey and x-client-info (supabase-js 2.x). No Content-Type is sent
// without a body, and the body is never read anyway.
export const CORS_ALLOW_HEADERS = 'authorization, apikey, x-client-info'
export const CORS_ALLOW_METHODS = 'POST'

export type DeleteAccountResponseBody =
  | { status: 'completed' }
  | { status: 'unauthorized' }
  | { status: 'admin_role_present' }
  | { status: 'origin_not_allowed' }
  | { status: 'failed'; code: FailureCode | 'server_misconfigured' }
  | { status: 'method_not_allowed' }

/**
 * Validates ACCOUNT_DELETION_ALLOWED_ORIGIN. It must be exactly one origin —
 * scheme://host[:port], no path, no trailing slash, no wildcard — over https
 * (http only for localhost/127.0.0.1 during local testing). Returns the
 * origin, or null when it is missing or not an exact origin.
 */
export function normaliseAllowedOrigin(value: string | undefined | null): string | null {
  if (typeof value !== 'string' || value === '' || value !== value.trim()) return null
  let url: URL
  try {
    url = new URL(value)
  } catch {
    return null
  }
  if (url.origin !== value) return null // path, slash, credentials, case or default-port differences
  const local = url.hostname === 'localhost' || url.hostname === '127.0.0.1'
  if (url.protocol !== 'https:' && !(url.protocol === 'http:' && local)) return null
  return value
}

/**
 * JSON response. Always sends Vary: Origin. Sends
 * Access-Control-Allow-Origin only when the request's Origin is exactly the
 * configured one.
 */
export function jsonResponse(
  body: DeleteAccountResponseBody | null,
  status: number,
  allowOrigin: string | null = null,
  preflight = false,
): Response {
  const headers: Record<string, string> = { Vary: 'Origin' }
  if (allowOrigin) {
    headers['Access-Control-Allow-Origin'] = allowOrigin
    if (preflight) {
      headers['Access-Control-Allow-Methods'] = CORS_ALLOW_METHODS
      headers['Access-Control-Allow-Headers'] = CORS_ALLOW_HEADERS
      headers['Access-Control-Max-Age'] = '600'
    }
  }
  if (body !== null) headers['Content-Type'] = 'application/json'
  return new Response(body === null ? null : JSON.stringify(body), { status, headers })
}

/** Extracts a Bearer token; anything else is treated as unauthenticated. */
export function bearerToken(req: Request): string | null {
  const header = req.headers.get('Authorization') ?? ''
  const match = /^Bearer\s+(\S+)$/i.exec(header.trim())
  return match ? match[1] : null
}

const MIN_SECRET_LENGTH = 32

export function isUsableSecret(secret: string | undefined | null): secret is string {
  return typeof secret === 'string' && secret.length >= MIN_SECRET_LENGTH
}

/** HMAC-SHA256 via Web Crypto (available in Deno and Node). */
export async function computeSubjectHmac(secret: string, userId: string): Promise<string> {
  const encoder = new TextEncoder()
  const key = await crypto.subtle.importKey('raw', encoder.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, [
    'sign',
  ])
  const signature = await crypto.subtle.sign('HMAC', key, encoder.encode(userId))
  return Array.from(new Uint8Array(signature), (byte) => byte.toString(16).padStart(2, '0')).join('')
}

/**
 * Order: verify token -> begin (admin check + log) -> purge app data (one DB
 * transaction) -> Storage -> Auth deleteUser -> complete. Data is removed
 * before identity, so any partial failure leaves an empty but working
 * account the user can simply retry with; every step is idempotent.
 */
export async function handleDeleteAccount(req: Request, deps: DeleteAccountDeps): Promise<Response> {
  const gate = corsGate(req, deps.allowedOrigin, deps.log)
  if (gate.done) return gate.response
  return handleAuthorised(req, deps, gate.respond)
}

export type Respond = (body: DeleteAccountResponseBody | null, status: number) => Response

export type CorsGateResult =
  | { done: true; response: Response }
  | { done: false; respond: Respond }

/**
 * The single CORS decision point, used by handleDeleteAccount and by the
 * deployed entry point (entry.ts). It runs before anything else:
 *   - missing/malformed configured origin -> 500 server_misconfigured;
 *   - an Origin header that is not exactly the configured origin
 *     (including "null" and lookalikes) -> 403, no CORS grant;
 *   - OPTIONS (preflight) -> answered here, 204 with the CORS grant only
 *     when the Origin matches; it never reaches authentication or deletion.
 * Otherwise returns `respond`, which adds the CORS grant to every later
 * response (success and errors) when the request came from the allowed
 * origin, and none when there was no Origin header (native clients).
 */
export function corsGate(
  req: Request,
  configuredOrigin: string | undefined,
  log: (event: string) => void,
): CorsGateResult {
  const allowedOrigin = normaliseAllowedOrigin(configuredOrigin)
  if (!allowedOrigin) {
    // Fails closed: without an explicit origin nothing is served.
    log('server_misconfigured')
    return { done: true, response: jsonResponse({ status: 'failed', code: 'server_misconfigured' }, 500) }
  }

  // Exact string comparison only: no substring, suffix or pattern matching.
  const origin = req.headers.get('Origin')
  if (origin !== null && origin !== allowedOrigin) {
    log('origin_rejected')
    return { done: true, response: jsonResponse({ status: 'origin_not_allowed' }, 403) }
  }
  const corsOrigin = origin === null ? null : allowedOrigin

  if (req.method === 'OPTIONS') return { done: true, response: jsonResponse(null, 204, corsOrigin, true) }

  return { done: false, respond: (body, status) => jsonResponse(body, status, corsOrigin) }
}

/** Everything after the CORS gate: method, token, admin rule, deletion. */
export async function handleAuthorised(req: Request, deps: DeleteAccountDeps, respond: Respond): Promise<Response> {
  if (req.method !== 'POST') return respond({ status: 'method_not_allowed' }, 405)

  const token = bearerToken(req)
  if (!token) return respond({ status: 'unauthorized' }, 401)

  let userId: string | null
  try {
    userId = await deps.getVerifiedUserId(token)
  } catch {
    userId = null
  }
  if (!userId) return respond({ status: 'unauthorized' }, 401)

  let subject: string
  let state: BeginStatus
  try {
    subject = await deps.subjectFor(userId)
    state = await deps.begin(userId, subject)
  } catch {
    deps.log('begin_failed')
    return respond({ status: 'failed', code: 'data_delete_failed' }, 500)
  }

  if (state === 'blocked_admin') {
    deps.log('blocked_admin')
    return respond({ status: 'admin_role_present' }, 409)
  }

  try {
    await deps.purge(userId, subject)
  } catch (error) {
    if (error instanceof AdminRolePresentError) {
      deps.log('blocked_admin')
      return respond({ status: 'admin_role_present' }, 409)
    }
    return failWith(deps, respond, subject, 'data_delete_failed')
  }

  try {
    await deps.removeStorageObjects(userId, subject)
  } catch (error) {
    deps.log(error instanceof StorageDeletionError ? `storage_${error.code}` : 'storage_error')
    return failWith(deps, respond, subject, 'storage_delete_failed')
  }

  try {
    await deps.deleteAuthUser(userId)
  } catch {
    return failWith(deps, respond, subject, 'auth_delete_failed')
  }

  try {
    await deps.complete(userId, subject)
  } catch {
    // The account and its data are gone; only the log update failed. Report
    // success to the user (it is true) and leave an operational trace.
    deps.log('complete_mark_failed')
  }
  deps.log('completed')
  return respond({ status: 'completed' }, 200)
}

async function failWith(
  deps: DeleteAccountDeps,
  respond: Respond,
  subject: string,
  code: FailureCode,
): Promise<Response> {
  deps.log(code)
  try {
    await deps.fail(subject, code)
  } catch {
    deps.log('fail_mark_failed')
  }
  return respond({ status: 'failed', code }, 500)
}
