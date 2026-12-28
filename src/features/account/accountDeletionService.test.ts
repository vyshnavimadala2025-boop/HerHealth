import { beforeEach, describe, expect, it, vi } from 'vitest'
import { FunctionsFetchError, FunctionsHttpError } from '@supabase/supabase-js'

const invokeMock = vi.fn()
vi.mock('@/lib/supabaseClient', () => ({
  supabase: { functions: { invoke: (...args: unknown[]) => invokeMock(...args) } },
}))

const { requestAccountDeletion } = await import('@/features/account/accountDeletionService')

function httpError(status: number, body: unknown) {
  const response = new Response(typeof body === 'string' ? body : JSON.stringify(body), { status })
  return { data: null, error: new FunctionsHttpError(response) }
}

beforeEach(() => {
  invokeMock.mockReset()
})

describe('requestAccountDeletion', () => {
  it('calls the delete-account function with POST and no body (the server derives the account from the token)', async () => {
    invokeMock.mockResolvedValue({ data: { status: 'completed' }, error: null })
    await requestAccountDeletion()
    expect(invokeMock).toHaveBeenCalledTimes(1)
    expect(invokeMock).toHaveBeenCalledWith('delete-account', { method: 'POST' })
  })

  it('reports completed only when the server says so', async () => {
    invokeMock.mockResolvedValue({ data: { status: 'completed' }, error: null })
    await expect(requestAccountDeletion()).resolves.toEqual({ status: 'completed' })
  })

  it('a 2xx without a completed status is not treated as completion', async () => {
    invokeMock.mockResolvedValue({ data: { status: 'something-else' }, error: null })
    await expect(requestAccountDeletion()).resolves.toEqual({ status: 'failed', stage: 'unknown' })
    invokeMock.mockResolvedValue({ data: null, error: null })
    await expect(requestAccountDeletion()).resolves.toEqual({ status: 'failed', stage: 'unknown' })
  })

  it('maps 409 admin_role_present', async () => {
    invokeMock.mockResolvedValue(httpError(409, { status: 'admin_role_present' }))
    await expect(requestAccountDeletion()).resolves.toEqual({ status: 'admin_role_present' })
  })

  it('maps 401 (function or gateway body) to unauthorized', async () => {
    invokeMock.mockResolvedValue(httpError(401, { status: 'unauthorized' }))
    await expect(requestAccountDeletion()).resolves.toEqual({ status: 'unauthorized' })
    invokeMock.mockResolvedValue(httpError(401, { msg: 'Invalid JWT' }))
    await expect(requestAccountDeletion()).resolves.toEqual({ status: 'unauthorized' })
  })

  it.each([
    ['data_delete_failed', 'data_not_deleted'],
    ['server_misconfigured', 'data_not_deleted'],
    ['storage_delete_failed', 'account_not_closed'],
    ['auth_delete_failed', 'account_not_closed'],
  ])('maps 500 %s to stage %s', async (code, stage) => {
    invokeMock.mockResolvedValue(httpError(500, { status: 'failed', code }))
    await expect(requestAccountDeletion()).resolves.toEqual({ status: 'failed', stage })
  })

  it('unknown codes, non-JSON bodies, 404 (not deployed), network errors and throws are "unknown"', async () => {
    invokeMock.mockResolvedValue(httpError(500, { status: 'failed', code: 'something_new' }))
    await expect(requestAccountDeletion()).resolves.toEqual({ status: 'failed', stage: 'unknown' })
    invokeMock.mockResolvedValue(httpError(502, '<html>bad gateway</html>'))
    await expect(requestAccountDeletion()).resolves.toEqual({ status: 'failed', stage: 'unknown' })
    invokeMock.mockResolvedValue(httpError(404, { message: 'Function not found' }))
    await expect(requestAccountDeletion()).resolves.toEqual({ status: 'failed', stage: 'unknown' })
    invokeMock.mockResolvedValue({ data: null, error: new FunctionsFetchError(new TypeError('offline')) })
    await expect(requestAccountDeletion()).resolves.toEqual({ status: 'failed', stage: 'unknown' })
    invokeMock.mockImplementation(() => Promise.reject(new Error('boom')))
    await expect(requestAccountDeletion()).resolves.toEqual({ status: 'failed', stage: 'unknown' })
  })
})
