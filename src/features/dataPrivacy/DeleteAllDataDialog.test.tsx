// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'

const toastSuccessMock = vi.fn()
vi.mock('sonner', () => ({ toast: { success: (...a: unknown[]) => toastSuccessMock(...a), error: vi.fn() } }))

const { default: DeleteAllDataDialog } = await import('@/features/dataPrivacy/DeleteAllDataDialog')
const { WELLNESS_DATA_KEPT, WELLNESS_DATA_REMOVED } = await import('@/features/dataPrivacy/wellnessDeletionCopy')

const onConfirm = vi.fn()
const onDeleted = vi.fn()
function openDialog() {
  render(<DeleteAllDataDialog onConfirmDeleteAll={onConfirm} onDeleted={onDeleted} />)
  fireEvent.click(screen.getByRole('button', { name: /delete all my wellness data/i }))
}
const confirmButton = () => screen.getByRole('button', { name: /delete wellness data permanently|deleting/i })
const typePhrase = (value = 'DELETE') =>
  fireEvent.change(screen.getByLabelText(/type delete to confirm/i), { target: { value } })

beforeEach(() => {
  onConfirm.mockReset()
  onDeleted.mockReset()
  toastSuccessMock.mockReset()
})
afterEach(() => {
  cleanup()
})

describe('DeleteAllDataDialog (wellness data)', () => {
  it('lists what is removed and what stays, including account, onboarding and feedback', () => {
    openDialog()
    for (const item of [...WELLNESS_DATA_REMOVED, ...WELLNESS_DATA_KEPT]) expect(screen.getByText(item)).toBeTruthy()
    expect(WELLNESS_DATA_KEPT.join(' ')).toMatch(/account and login/)
    expect(WELLNESS_DATA_KEPT.join(' ')).toMatch(/onboarding/)
    expect(WELLNESS_DATA_KEPT.join(' ')).toMatch(/Feedback/)
    expect(onConfirm).not.toHaveBeenCalled()
  })

  it('needs the exact phrase before it can be confirmed', () => {
    openDialog()
    expect(confirmButton().hasAttribute('disabled')).toBe(true)
    typePhrase('delete')
    expect(confirmButton().hasAttribute('disabled')).toBe(true)
    typePhrase()
    expect(confirmButton().hasAttribute('disabled')).toBe(false)
  })

  it('reports success (account still active) only after the server confirms', async () => {
    onConfirm.mockResolvedValue(undefined)
    openDialog()
    typePhrase()
    await act(async () => fireEvent.click(confirmButton()))
    expect(onConfirm).toHaveBeenCalledTimes(1)
    expect(toastSuccessMock).toHaveBeenCalledWith(expect.stringMatching(/account is still active/))
    expect(onDeleted).toHaveBeenCalledTimes(1)
  })

  it('on failure: shows the error, stays open, reports no success, and allows a retry', async () => {
    onConfirm.mockRejectedValueOnce(new Error('We couldn’t delete your data. Nothing was changed — please try again.'))
    onConfirm.mockResolvedValueOnce(undefined)
    openDialog()
    typePhrase()
    await act(async () => fireEvent.click(confirmButton()))
    expect(screen.getByRole('alert').textContent).toMatch(/Nothing was changed/)
    expect(toastSuccessMock).not.toHaveBeenCalled()
    expect(onDeleted).not.toHaveBeenCalled()
    await act(async () => fireEvent.click(confirmButton()))
    expect(onDeleted).toHaveBeenCalledTimes(1)
  })
})
