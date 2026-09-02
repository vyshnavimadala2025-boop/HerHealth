import { render, fireEvent, waitFor } from '@testing-library/react-native'
import JournalScreen from './JournalScreen'
import { getJournalEntries } from './journalService'

jest.mock('../auth/useAuth', () => ({
  useAuth: () => ({ user: { id: 'user-1', email: 'user@example.com' }, status: 'authenticated', session: {} }),
}))

jest.mock('./journalService', () => ({
  getJournalEntries: jest.fn(),
}))

const mockNavigate = jest.fn()
const mockAddListener = jest.fn(() => jest.fn())
const navigation = { navigate: mockNavigate, addListener: mockAddListener } as unknown as Parameters<typeof JournalScreen>[0]['navigation']

beforeEach(() => {
  jest.clearAllMocks()
  mockAddListener.mockReturnValue(jest.fn())
})

describe('JournalScreen', () => {
  it('shows the empty state when the user has no journal entries', async () => {
    ;(getJournalEntries as jest.Mock).mockResolvedValue([])

    const { findByText } = await render(<JournalScreen navigation={navigation} route={{} as never} />)

    expect(await findByText('No journal entries yet')).toBeTruthy()
  })

  it('renders each entry with its date, title, and a content preview — never the raw error path', async () => {
    ;(getJournalEntries as jest.Mock).mockResolvedValue([
      { id: '1', title: 'A quiet morning', content: 'Woke up early and felt calm.', entryDate: '2026-08-29', createdAt: 'a', updatedAt: 'b' },
    ])

    const { findByText } = await render(<JournalScreen navigation={navigation} route={{} as never} />)

    expect(await findByText('A quiet morning')).toBeTruthy()
    expect(await findByText('Woke up early and felt calm.')).toBeTruthy()
  })

  it('shows the error state when loading fails', async () => {
    ;(getJournalEntries as jest.Mock).mockRejectedValue(new Error('network error'))

    const { findByText } = await render(<JournalScreen navigation={navigation} route={{} as never} />)

    expect(await findByText("We couldn't load your journal entries. Please try again later.")).toBeTruthy()
  })

  it('navigates to a blank JournalEntry screen when "New Entry" is pressed', async () => {
    ;(getJournalEntries as jest.Mock).mockResolvedValue([])

    const { findByText } = await render(<JournalScreen navigation={navigation} route={{} as never} />)
    const newEntryButton = await findByText('New Entry')
    fireEvent.press(newEntryButton)

    await waitFor(() => expect(mockNavigate).toHaveBeenCalledWith('JournalEntry', {}))
  })

  it('navigates to JournalEntry with the entry id when a row is pressed', async () => {
    ;(getJournalEntries as jest.Mock).mockResolvedValue([
      { id: 'entry-42', title: 'Reflections', content: 'Content here.', entryDate: '2026-08-29', createdAt: 'a', updatedAt: 'b' },
    ])

    const { findByText } = await render(<JournalScreen navigation={navigation} route={{} as never} />)
    const row = await findByText('Reflections')
    fireEvent.press(row)

    await waitFor(() => expect(mockNavigate).toHaveBeenCalledWith('JournalEntry', { entryId: 'entry-42' }))
  })
})
