import { beforeEach, describe, expect, it, vi } from 'vitest'

/**
 * With the REAL central feature-availability config ('aiConversation' is
 * 'unavailable'), the chat service must refuse before touching Supabase —
 * so no code path can reach ai_send_message() or create a conversation
 * while chat is unavailable, whatever the UI does.
 */

const rpcMock = vi.fn()
const fromMock = vi.fn()

vi.mock('@/lib/supabaseClient', () => ({
  supabase: {
    rpc: (...args: unknown[]) => rpcMock(...args),
    from: (...args: unknown[]) => fromMock(...args),
  },
}))

const { sendMessage, createConversation } = await import('@/features/aiIntelligence/conversationService')
const { FeatureUnavailableError } = await import('@/features/featureAvailability/featureAvailability')

beforeEach(() => {
  rpcMock.mockReset()
  fromMock.mockReset()
})

describe('conversationService while AI conversation is unavailable', () => {
  it('sendMessage rejects and never calls ai_send_message()', async () => {
    await expect(sendMessage('conv-1', 'hello', 'draft', 'mock-v1')).rejects.toBeInstanceOf(FeatureUnavailableError)
    expect(rpcMock).not.toHaveBeenCalled()
  })

  it('createConversation rejects and never inserts a conversation', async () => {
    await expect(createConversation('user-1', 'ask_sirila', false)).rejects.toBeInstanceOf(FeatureUnavailableError)
    expect(fromMock).not.toHaveBeenCalled()
  })
})
