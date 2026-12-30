// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, render, screen } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import type { AiConversation, AiMessage } from '@/features/aiIntelligence/types'

/**
 * SIRILA Intelligence pages with the REAL central feature-availability
 * config ('aiConversation' = 'unavailable'). Data hooks are mocked so the
 * test controls what "existing history" looks like; the write-path
 * components are replaced with markers so their absence is observable.
 */

const conversation: AiConversation = {
  id: 'conv-1',
  title: 'Tired this week',
  capability: 'ask_sirila',
  status: 'active',
  memoryEnabled: false,
  createdAt: '2026-12-01T10:00:00.000Z',
  updatedAt: '2026-12-01T10:05:00.000Z',
}

const messages: AiMessage[] = [
  {
    id: 'm1',
    conversationId: 'conv-1',
    role: 'user',
    content: 'Earlier message from the user',
    safetyTier: 'routine',
    modelUsed: null,
    createdAt: '2026-12-01T10:00:00.000Z',
  },
  {
    id: 'm2',
    conversationId: 'conv-1',
    role: 'assistant',
    content: 'Earlier stored reply',
    safetyTier: 'emergency',
    modelUsed: 'mock-v1',
    createdAt: '2026-12-01T10:00:05.000Z',
  },
]

const sendMock = vi.fn()
const createMock = vi.fn()

vi.mock('@/features/aiIntelligence/useConversation', () => ({
  useConversation: () => ({
    conversation,
    messages,
    loadStatus: 'ready',
    sendStatus: 'idle',
    sendError: null,
    send: sendMock,
    stop: vi.fn(),
    retry: vi.fn(),
  }),
}))
vi.mock('@/features/aiIntelligence/useConversations', () => ({
  useConversations: () => ({
    conversations: [conversation],
    status: 'ready',
    create: createMock,
    rename: vi.fn(),
    archive: vi.fn(),
    remove: vi.fn(),
    retry: vi.fn(),
  }),
}))
vi.mock('@/features/aiIntelligence/useAiMemory', () => ({
  useAiMemory: () => ({ items: [], status: 'ready', remember: vi.fn(), forget: vi.fn(), clearAll: vi.fn(), retry: vi.fn() }),
}))
vi.mock('@/features/aiIntelligence/useAiSymptomJournal', () => ({
  useAiSymptomJournal: () => ({ entries: [], status: 'ready', create: vi.fn(), remove: vi.fn(), retry: vi.fn() }),
}))
vi.mock('@/features/aiIntelligence/MessageComposer', () => ({ default: () => <div>COMPOSER</div> }))
vi.mock('@/features/aiIntelligence/RememberThisPrompt', () => ({ default: () => <div>REMEMBER_PROMPT</div> }))
vi.mock('@/features/aiIntelligence/ResponseFeedback', () => ({ default: () => <div>FEEDBACK_PROMPT</div> }))
vi.mock('@/features/aiIntelligence/SaveToJournalPrompt', () => ({ default: () => <div>SAVE_TO_JOURNAL_PROMPT</div> }))
vi.mock('@/features/aiIntelligence/ConsentGate', () => ({ default: () => <div>CONSENT_GATE</div> }))

const { default: AiIntelligenceHomePage } = await import('@/pages/ai/AiIntelligenceHomePage')
const { default: AiConversationPage } = await import('@/pages/ai/AiConversationPage')
const { default: AiSymptomJournalPage } = await import('@/pages/ai/AiSymptomJournalPage')
const { default: SirilaIntelligenceSection } = await import('@/features/marketing/SirilaIntelligenceSection')

function renderRoute(path: string) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/ai" element={<AiIntelligenceHomePage />} />
        <Route path="/ai/journal" element={<AiSymptomJournalPage />} />
        <Route path="/ai/:conversationId" element={<AiConversationPage />} />
      </Routes>
    </MemoryRouter>,
  )
}

afterEach(() => {
  cleanup()
  sendMock.mockReset()
  createMock.mockReset()
})

describe('SIRILA Intelligence home while chat is unavailable', () => {
  it('explains that conversational AI is being prepared, instead of the preview banner', () => {
    renderRoute('/ai')
    expect(screen.getByText('Conversational AI is being prepared.')).toBeTruthy()
    expect(screen.queryByText(/Internal preview/)).toBeNull()
  })

  it('offers no way to start a conversation and skips the consent gate', () => {
    renderRoute('/ai')
    expect(screen.queryByRole('button', { name: 'Start' })).toBeNull()
    expect(screen.queryByText('CONSENT_GATE')).toBeNull()
    expect(createMock).not.toHaveBeenCalled()
  })

  it('keeps existing conversations listed', () => {
    renderRoute('/ai')
    expect(screen.getByText('Your conversations')).toBeTruthy()
    expect(screen.getByText('Tired this week')).toBeTruthy()
  })

  it('keeps the existing emergency-services guidance visible', () => {
    renderRoute('/ai')
    expect(
      screen.getByText(/If you are experiencing a medical emergency, contact emergency services in your area immediately\./),
    ).toBeTruthy()
  })
})

describe('SIRILA Intelligence conversation while chat is unavailable', () => {
  it('shows the stored history read-only: no composer, no write prompts', () => {
    renderRoute('/ai/conv-1')
    expect(screen.getByText('Earlier message from the user')).toBeTruthy()
    expect(screen.getByText('Earlier stored reply')).toBeTruthy()
    expect(screen.queryByText('COMPOSER')).toBeNull()
    expect(screen.queryByText('REMEMBER_PROMPT')).toBeNull()
    expect(screen.queryByText('FEEDBACK_PROMPT')).toBeNull()
    expect(screen.queryByText('SAVE_TO_JOURNAL_PROMPT')).toBeNull()
    expect(sendMock).not.toHaveBeenCalled()
  })

  it('says new messages cannot be sent, without inventing any reply', () => {
    renderRoute('/ai/conv-1')
    expect(screen.getByText(/New messages can’t be sent yet\./)).toBeTruthy()
    expect(screen.getAllByText(/Earlier stored reply/)).toHaveLength(1)
  })

  it('preserves the existing emergency-tier treatment on stored messages', () => {
    renderRoute('/ai/conv-1')
    expect(screen.getByText('Possible emergency detected')).toBeTruthy()
  })
})

describe('Symptom journal while chat is unavailable', () => {
  it('shows the unavailable notice and an honest empty state', () => {
    renderRoute('/ai/journal')
    expect(screen.getByText('Conversational AI is being prepared.')).toBeTruthy()
    expect(screen.getByText(/will appear here once it’s ready/)).toBeTruthy()
  })
})

describe('Marketing section while chat is unavailable', () => {
  it('does not invite visitors to try it, and labels the sample as illustrative', () => {
    render(
      <MemoryRouter>
        <SirilaIntelligenceSection />
      </MemoryRouter>,
    )
    expect(screen.queryByText(/Try SIRILA Intelligence/)).toBeNull()
    expect(screen.getByText('Being prepared — not yet available')).toBeTruthy()
    expect(screen.getByText(/Illustrative example only — not a real SIRILA response/)).toBeTruthy()
  })
})
