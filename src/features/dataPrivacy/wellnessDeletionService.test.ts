import { beforeEach, describe, expect, it, vi } from 'vitest'

const rpcMock = vi.fn()
vi.mock('@/lib/supabaseClient', () => ({
  supabase: { rpc: (...args: unknown[]) => rpcMock(...args) },
}))

const { deleteAllWellnessData } = await import('@/features/dataPrivacy/wellnessDeletionService')

beforeEach(() => {
  rpcMock.mockReset()
})

describe('deleteAllWellnessData', () => {
  it('calls delete_my_wellness_data with no arguments (the server uses auth.uid())', async () => {
    rpcMock.mockResolvedValue({ data: { daily_checkins: 2 }, error: null })
    await expect(deleteAllWellnessData()).resolves.toEqual({ daily_checkins: 2 })
    expect(rpcMock).toHaveBeenCalledWith('delete_my_wellness_data')
    expect(rpcMock.mock.calls[0]).toHaveLength(1)
  })

  it('throws a friendly all-or-nothing message and never exposes the database error', async () => {
    rpcMock.mockResolvedValue({ data: null, error: { message: 'permission denied for function x', code: '42501' } })
    const error = await deleteAllWellnessData().catch((e: unknown) => e as Error)
    expect(error).toBeInstanceOf(Error)
    expect((error as Error).message).toMatch(/Nothing was changed/)
    expect((error as Error).message).not.toMatch(/permission|function/)
  })
})
