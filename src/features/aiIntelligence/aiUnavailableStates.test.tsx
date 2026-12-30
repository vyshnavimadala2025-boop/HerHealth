// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, render, renderHook, screen, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'

/**
 * RQ-05 UI: when the AI tables or admin_ai_safety_metrics() aren't in the
 * database, pages show a calm "not available" state with no retry, instead
 * of a red error. A real error still shows the error state with Retry.
 */

const listConversations = vi.fn()
const getAdminAiSafetyMetrics = vi.fn()

const authValue = { user: { id: 'u1' } }
vi.mock('@/features/auth/useAuth', () => ({ useAuth: () => authValue }))
vi.mock('@/features/auth/useLogout', () => ({ useLogout: () => ({ logout: vi.fn(), isLoggingOut: false }) }))
vi.mock('@/features/aiIntelligence/conversationService', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/features/aiIntelligence/conversationService')>()),
  listConversations: (...args: unknown[]) => listConversations(...args),
}))
vi.mock('@/features/admin/aiSafety/adminAiSafetyService', () => ({
  getAdminAiSafetyMetrics: () => getAdminAiSafetyMetrics(),
}))

const { FeatureUnavailableError } = await import('@/lib/supabaseErrors')
const { useConversations } = await import('@/features/aiIntelligence/useConversations')
const { default: ConversationList } = await import('@/features/aiIntelligence/ConversationList')
const { default: AdminSettingsPage } = await import('@/pages/admin/AdminSettingsPage')

afterEach(() => {
  cleanup()
  vi.clearAllMocks()
})

const listProps = { conversations: [], onRename: vi.fn(), onArchive: vi.fn(), onDelete: vi.fn(), onRetry: vi.fn() }

describe('SIRILA Intelligence conversations', () => {
  it('useConversations reports "unavailable" for FeatureUnavailableError and "error" otherwise', async () => {
    listConversations.mockRejectedValueOnce(new FeatureUnavailableError())
    const missing = renderHook(() => useConversations())
    await waitFor(() => expect(missing.result.current.status).toBe('unavailable'))

    listConversations.mockRejectedValueOnce(new Error('Unable to load'))
    const failed = renderHook(() => useConversations())
    await waitFor(() => expect(failed.result.current.status).toBe('error'))
  })

  it('shows a calm notice with no Retry when unavailable', () => {
    render(<MemoryRouter><ConversationList status="unavailable" {...listProps} /></MemoryRouter>)
    expect(screen.getByText('Saved conversations aren’t available yet')).toBeTruthy()
    expect(screen.queryByText("We couldn't load your conversations")).toBeNull()
    expect(screen.queryByRole('button', { name: /retry/i })).toBeNull()
  })

  it('still shows the error state with Retry for a real error', () => {
    render(<MemoryRouter><ConversationList status="error" {...listProps} /></MemoryRouter>)
    expect(screen.getByText("We couldn't load your conversations")).toBeTruthy()
    expect(screen.getByRole('button', { name: /retry/i })).toBeTruthy()
  })
})

describe('Admin settings: AI safety card', () => {
  it('says "not available in this environment" (no Retry) when the RPC is missing', async () => {
    getAdminAiSafetyMetrics.mockRejectedValueOnce(new FeatureUnavailableError())
    render(<MemoryRouter><AdminSettingsPage /></MemoryRouter>)
    expect(await screen.findByText(/Not available in this environment/)).toBeTruthy()
    expect(screen.queryByText('Unable to load AI safety metrics.')).toBeNull()
  })

  it('keeps the error and Retry for any other failure', async () => {
    getAdminAiSafetyMetrics.mockRejectedValueOnce({ code: '42501', message: 'admin access required' })
    render(<MemoryRouter><AdminSettingsPage /></MemoryRouter>)
    expect(await screen.findByText('Unable to load AI safety metrics.')).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Retry' })).toBeTruthy()
  })
})
