import { beforeEach, describe, expect, it, vi } from 'vitest'

/**
 * profiles.email is nullable since 0027a_core_hardening.sql (D4). The app
 * must carry a missing email through as null — never as a placeholder
 * address — while email-based accounts keep working unchanged.
 */

const maybeSingleMock = vi.fn()
const rpcMock = vi.fn()

vi.mock('@/lib/supabaseClient', () => ({
  supabase: {
    from: () => ({ select: () => ({ eq: () => ({ maybeSingle: () => maybeSingleMock() }) }) }),
    rpc: (...args: unknown[]) => rpcMock(...args),
  },
}))

const { getProfile } = await import('@/features/profile/profileService')
const { listAdminUsers, getAdminUserDetail } = await import('@/features/admin/users/adminUsersService')

const baseProfileRow = {
  id: 'user-1',
  full_name: 'Asha',
  age_range: null,
  tracking_preferences: [],
  onboarding_completed: true,
}

const baseAdminRow = {
  id: 'user-1',
  full_name: 'Asha',
  created_at: '2026-12-01T00:00:00.000Z',
  onboarding_completed: true,
  onboarding_completed_at: null,
  last_active_at: null,
}

beforeEach(() => {
  maybeSingleMock.mockReset()
  rpcMock.mockReset()
})

describe('getProfile', () => {
  it('maps a missing email to null, with no placeholder', async () => {
    maybeSingleMock.mockResolvedValue({ data: { ...baseProfileRow, email: null }, error: null })
    const profile = await getProfile('user-1')
    expect(profile?.email).toBeNull()
  })

  it('keeps an existing email unchanged', async () => {
    maybeSingleMock.mockResolvedValue({ data: { ...baseProfileRow, email: 'asha@example.com' }, error: null })
    const profile = await getProfile('user-1')
    expect(profile?.email).toBe('asha@example.com')
  })
})

describe('admin user lookups', () => {
  it('listAdminUsers carries a missing email through as null', async () => {
    rpcMock.mockResolvedValue({ data: [{ ...baseAdminRow, email: null, total_count: 1 }], error: null })
    const result = await listAdminUsers({
      search: '',
      onboarding: 'all',
      activity: 'all',
      sort: 'newest',
      page: 1,
      pageSize: 25,
    })
    expect(result.rows[0].email).toBeNull()
  })

  it('getAdminUserDetail carries a missing email through as null', async () => {
    rpcMock.mockResolvedValue({ data: [{ ...baseAdminRow, email: null, is_admin: false }], error: null })
    const detail = await getAdminUserDetail('user-1')
    expect(detail?.email).toBeNull()
  })
})
