import { render, fireEvent, waitFor } from '@testing-library/react-native'
import JournalForm from './JournalForm'
import type { JournalEntry } from './types'

const savedEntry: JournalEntry = {
  id: '1',
  title: 'Saved title',
  content: 'Saved content',
  entryDate: '2026-08-29',
  createdAt: 'a',
  updatedAt: 'b',
}

describe('JournalForm — create', () => {
  it('shows validation errors and does not call onSave when title and content are empty', async () => {
    const onSave = jest.fn()
    const { findByText } = await render(<JournalForm editingEntry={null} onSave={onSave} onSaved={jest.fn()} />)

    fireEvent.press(await findByText('Save Entry'))

    expect(await findByText('Title is required')).toBeTruthy()
    expect(await findByText('Journal content is required')).toBeTruthy()
    expect(onSave).not.toHaveBeenCalled()
  })

  it('calls onSave with trimmed title/content and calls onSaved on success', async () => {
    const onSave = jest.fn().mockResolvedValue(savedEntry)
    const onSaved = jest.fn()
    const { findByPlaceholderText, findByText } = await render(<JournalForm editingEntry={null} onSave={onSave} onSaved={onSaved} />)

    fireEvent.changeText(await findByPlaceholderText('Give this entry a title'), '  My title  ')
    fireEvent.changeText(await findByPlaceholderText("Write what's on your mind…"), '  My content  ')
    fireEvent.press(await findByText('Save Entry'))

    await waitFor(() => expect(onSave).toHaveBeenCalled())
    const input = onSave.mock.calls[0][0]
    expect(input.title).toBe('My title')
    expect(input.content).toBe('My content')
    expect(typeof input.entryDate).toBe('string')
    expect(onSaved).toHaveBeenCalledWith(savedEntry)
    expect(await findByText('Journal entry saved.')).toBeTruthy()
  })

  it('shows a safe error message when onSave rejects, never a raw payload', async () => {
    const onSave = jest.fn().mockRejectedValue(new Error('We could not save your journal entry. Please try again.'))
    const { findByPlaceholderText, findByText } = await render(<JournalForm editingEntry={null} onSave={onSave} onSaved={jest.fn()} />)

    fireEvent.changeText(await findByPlaceholderText('Give this entry a title'), 'Title')
    fireEvent.changeText(await findByPlaceholderText("Write what's on your mind…"), 'Content')
    fireEvent.press(await findByText('Save Entry'))

    expect(await findByText('We could not save your journal entry. Please try again.')).toBeTruthy()
  })
})

describe('JournalForm — edit', () => {
  it('pre-fills fields from editingEntry and preserves its original entryDate on save', async () => {
    const onSave = jest.fn().mockResolvedValue(savedEntry)
    const { findByDisplayValue, findByText } = await render(<JournalForm editingEntry={savedEntry} onSave={onSave} onSaved={jest.fn()} />)

    expect(await findByDisplayValue('Saved title')).toBeTruthy()
    expect(await findByDisplayValue('Saved content')).toBeTruthy()

    fireEvent.press(await findByText('Update Entry'))

    await waitFor(() => expect(onSave).toHaveBeenCalled())
    expect(onSave.mock.calls[0][0].entryDate).toBe('2026-08-29')
  })
})
