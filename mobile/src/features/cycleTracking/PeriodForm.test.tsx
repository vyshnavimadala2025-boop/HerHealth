import { render, fireEvent, waitFor } from '@testing-library/react-native'
import PeriodForm from './PeriodForm'
import type { PeriodRecord } from './types'

const savedRecord: PeriodRecord = {
  id: '1',
  startDate: '2026-08-01',
  endDate: '2026-08-05',
  note: 'Saved note',
  createdAt: 'a',
  updatedAt: 'b',
}

describe('PeriodForm — create', () => {
  it('renders the required fields', async () => {
    const { findByTestId, findByText } = await render(
      <PeriodForm editingRecord={null} onSave={jest.fn()} onSaved={jest.fn()} onCancelEdit={jest.fn()} />,
    )

    expect(await findByTestId('cycle-period-start-date')).toBeTruthy()
    expect(await findByTestId('cycle-period-end-date')).toBeTruthy()
    expect(await findByText('Save Period')).toBeTruthy()
  })

  it('blocks submission with no start date and shows a validation message', async () => {
    const onSave = jest.fn()
    const { findByText } = await render(<PeriodForm editingRecord={null} onSave={onSave} onSaved={jest.fn()} onCancelEdit={jest.fn()} />)

    fireEvent.press(await findByText('Save Period'))

    expect(await findByText('Start date is required')).toBeTruthy()
    expect(onSave).not.toHaveBeenCalled()
  })

  it('blocks submission with a malformed date and shows a validation message', async () => {
    const onSave = jest.fn()
    const { findByTestId, findByText } = await render(
      <PeriodForm editingRecord={null} onSave={onSave} onSaved={jest.fn()} onCancelEdit={jest.fn()} />,
    )

    fireEvent.changeText(await findByTestId('cycle-period-start-date'), '2026-02-30')
    fireEvent.press(await findByText('Save Period'))

    expect(await findByText('Enter a valid date as YYYY-MM-DD')).toBeTruthy()
    expect(onSave).not.toHaveBeenCalled()
  })

  it('blocks submission when the end date is before the start date', async () => {
    const onSave = jest.fn()
    const { findByTestId, findByText } = await render(
      <PeriodForm editingRecord={null} onSave={onSave} onSaved={jest.fn()} onCancelEdit={jest.fn()} />,
    )

    fireEvent.changeText(await findByTestId('cycle-period-start-date'), '2026-08-10')
    fireEvent.changeText(await findByTestId('cycle-period-end-date'), '2026-08-05')
    fireEvent.press(await findByText('Save Period'))

    expect(await findByText('End date cannot be before the start date')).toBeTruthy()
    expect(onSave).not.toHaveBeenCalled()
  })

  it('blocks submission when the start date is in the future', async () => {
    const onSave = jest.fn()
    const { findByTestId, findByText } = await render(
      <PeriodForm editingRecord={null} onSave={onSave} onSaved={jest.fn()} onCancelEdit={jest.fn()} />,
    )

    fireEvent.changeText(await findByTestId('cycle-period-start-date'), '2099-01-01')
    fireEvent.press(await findByText('Save Period'))

    expect(await findByText('Start date cannot be in the future')).toBeTruthy()
    expect(onSave).not.toHaveBeenCalled()
  })

  it('calls onSave with valid data and calls onSaved on success', async () => {
    const onSave = jest.fn().mockResolvedValue(savedRecord)
    const onSaved = jest.fn()
    const { findByTestId, findByText } = await render(
      <PeriodForm editingRecord={null} onSave={onSave} onSaved={onSaved} onCancelEdit={jest.fn()} />,
    )

    fireEvent.changeText(await findByTestId('cycle-period-start-date'), '2026-08-01')
    fireEvent.changeText(await findByTestId('cycle-period-end-date'), '2026-08-05')
    fireEvent.press(await findByText('Save Period'))

    await waitFor(() => expect(onSave).toHaveBeenCalledWith({ startDate: '2026-08-01', endDate: '2026-08-05', note: null }))
    expect(onSaved).toHaveBeenCalledWith(savedRecord)
    expect(await findByText('Period saved.')).toBeTruthy()
  })

  it('allows submission with no end date (ongoing period)', async () => {
    const onSave = jest.fn().mockResolvedValue(savedRecord)
    const { findByTestId, findByText } = await render(
      <PeriodForm editingRecord={null} onSave={onSave} onSaved={jest.fn()} onCancelEdit={jest.fn()} />,
    )

    fireEvent.changeText(await findByTestId('cycle-period-start-date'), '2026-08-01')
    fireEvent.press(await findByText('Save Period'))

    await waitFor(() => expect(onSave).toHaveBeenCalledWith({ startDate: '2026-08-01', endDate: null, note: null }))
  })

  it('shows a safe error message when onSave rejects', async () => {
    const onSave = jest.fn().mockRejectedValue(new Error('We could not save your period record. Please try again.'))
    const { findByTestId, findByText } = await render(
      <PeriodForm editingRecord={null} onSave={onSave} onSaved={jest.fn()} onCancelEdit={jest.fn()} />,
    )

    fireEvent.changeText(await findByTestId('cycle-period-start-date'), '2026-08-01')
    fireEvent.press(await findByText('Save Period'))

    expect(await findByText('We could not save your period record. Please try again.')).toBeTruthy()
  })
})

describe('PeriodForm — edit', () => {
  it('pre-fills fields from editingRecord and submits the update', async () => {
    const onSave = jest.fn().mockResolvedValue(savedRecord)
    const { findByDisplayValue, findByText } = await render(
      <PeriodForm editingRecord={savedRecord} onSave={onSave} onSaved={jest.fn()} onCancelEdit={jest.fn()} />,
    )

    expect(await findByDisplayValue('2026-08-01')).toBeTruthy()
    expect(await findByDisplayValue('2026-08-05')).toBeTruthy()
    expect(await findByDisplayValue('Saved note')).toBeTruthy()

    fireEvent.press(await findByText('Update Period'))

    await waitFor(() => expect(onSave).toHaveBeenCalledWith({ startDate: '2026-08-01', endDate: '2026-08-05', note: 'Saved note' }))
  })

  it('shows a Cancel button that calls onCancelEdit', async () => {
    const onCancelEdit = jest.fn()
    const { findByText } = await render(
      <PeriodForm editingRecord={savedRecord} onSave={jest.fn()} onSaved={jest.fn()} onCancelEdit={onCancelEdit} />,
    )

    fireEvent.press(await findByText('Cancel'))
    expect(onCancelEdit).toHaveBeenCalled()
  })
})
