// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'

const requestMock = vi.fn()
vi.mock('@/features/account/accountDeletionService', () => ({
  requestAccountDeletion: () => requestMock(),
}))
const clearLocalSessionMock = vi.fn()
vi.mock('@/features/auth/authService', () => ({
  clearLocalSession: () => clearLocalSessionMock(),
}))
const clearBaselineMock = vi.fn()
vi.mock('@/features/interactionIntelligence/baselineStore', () => ({ clearBaseline: () => clearBaselineMock() }))
const resetConsentMock = vi.fn()
vi.mock('@/features/interactionIntelligence/consent', () => ({
  resetInteractionIntelligenceConsent: () => resetConsentMock(),
}))
const toastSuccessMock = vi.fn()
vi.mock('sonner', () => ({ toast: { success: (...a: unknown[]) => toastSuccessMock(...a), error: vi.fn() } }))
const navigateMock = vi.fn()
vi.mock('react-router-dom', async (importOriginal) => {
  const actual = await importOriginal<typeof import('react-router-dom')>()
  return { ...actual, useNavigate: () => navigateMock }
})

const { default: DeleteAccountDialog } = await import('@/features/account/DeleteAccountDialog')
const { ACCOUNT_DELETION_MESSAGES, isDeleteAccountConfirmed } = await import('@/features/account/accountDeletionCopy')

function openDialog() {
  render(
    <MemoryRouter>
      <DeleteAccountDialog />
    </MemoryRouter>,
  )
  fireEvent.click(screen.getByRole('button', { name: /delete account/i }))
}
const confirmButton = () => screen.getByRole('button', { name: /delete my account permanently|try again|deleting account/i })
const confirmFully = () => {
  fireEvent.click(screen.getByRole('checkbox'))
  fireEvent.change(screen.getByLabelText(/type delete my account/i), { target: { value: 'DELETE MY ACCOUNT' } })
}

beforeEach(() => {
  for (const m of [requestMock, clearLocalSessionMock, clearBaselineMock, resetConsentMock, toastSuccessMock, navigateMock]) m.mockReset()
})
afterEach(() => {
  cleanup()
})

describe('isDeleteAccountConfirmed', () => {
  it('needs both the acknowledgement and the exact phrase', () => {
    expect(isDeleteAccountConfirmed('DELETE MY ACCOUNT', true)).toBe(true)
    expect(isDeleteAccountConfirmed('DELETE MY ACCOUNT', false)).toBe(false)
    expect(isDeleteAccountConfirmed('delete my account', true)).toBe(false)
    expect(isDeleteAccountConfirmed('DELETE', true)).toBe(false)
    expect(isDeleteAccountConfirmed('', true)).toBe(false)
  })
})

describe('DeleteAccountDialog', () => {
  it('opening the dialog sends nothing; it explains permanence and the admin restriction', () => {
    openDialog()
    expect(requestMock).not.toHaveBeenCalled()
    expect(screen.getByText(/cannot be undone/i)).toBeTruthy()
    expect(screen.getByText(/administrator accounts can’t be deleted here/i)).toBeTruthy()
  })

  it('the confirm button stays disabled until BOTH confirmations are given', () => {
    openDialog()
    expect(confirmButton().hasAttribute('disabled')).toBe(true)
    fireEvent.change(screen.getByLabelText(/type delete my account/i), { target: { value: 'DELETE MY ACCOUNT' } })
    expect(confirmButton().hasAttribute('disabled')).toBe(true)
    fireEvent.click(screen.getByRole('checkbox'))
    expect(confirmButton().hasAttribute('disabled')).toBe(false)
    fireEvent.click(screen.getByRole('checkbox'))
    expect(confirmButton().hasAttribute('disabled')).toBe(true)
  })

  it('shows progress and claims nothing until the server answers', async () => {
    let resolve!: (v: unknown) => void
    requestMock.mockReturnValue(new Promise((r) => (resolve = r)))
    openDialog()
    confirmFully()
    fireEvent.click(confirmButton())
    expect(await screen.findByText(/deleting your account/i)).toBeTruthy()
    expect(screen.queryByText(/has been deleted/i)).toBeNull()
    expect(clearLocalSessionMock).not.toHaveBeenCalled()
    expect(navigateMock).not.toHaveBeenCalled()
    await act(async () => resolve({ status: 'completed' }))
    expect(requestMock).toHaveBeenCalledTimes(1)
  })

  it('on server-confirmed completion: clears the local session and local data, then leaves', async () => {
    requestMock.mockResolvedValue({ status: 'completed' })
    openDialog()
    confirmFully()
    await act(async () => fireEvent.click(confirmButton()))
    expect(clearLocalSessionMock).toHaveBeenCalledTimes(1)
    expect(clearBaselineMock).toHaveBeenCalledTimes(1)
    expect(resetConsentMock).toHaveBeenCalledTimes(1)
    expect(toastSuccessMock).toHaveBeenCalledWith('Your SIRILA account has been permanently deleted.')
    expect(navigateMock).toHaveBeenCalledWith('/login', { replace: true })
  })

  it('a local clean-up error still finishes (the account is already gone)', async () => {
    requestMock.mockResolvedValue({ status: 'completed' })
    clearLocalSessionMock.mockRejectedValue(new Error('storage'))
    openDialog()
    confirmFully()
    await act(async () => fireEvent.click(confirmButton()))
    expect(navigateMock).toHaveBeenCalledWith('/login', { replace: true })
  })

  it('admin: explains the restriction, signs nothing out and blocks resubmission', async () => {
    requestMock.mockResolvedValue({ status: 'admin_role_present' })
    openDialog()
    confirmFully()
    await act(async () => fireEvent.click(confirmButton()))
    expect(screen.getByRole('alert').textContent).toBe(ACCOUNT_DELETION_MESSAGES.admin_role_present)
    expect(confirmButton().hasAttribute('disabled')).toBe(true)
    expect(clearLocalSessionMock).not.toHaveBeenCalled()
    expect(navigateMock).not.toHaveBeenCalled()
    expect(toastSuccessMock).not.toHaveBeenCalled()
  })

  it('unauthorized: asks to log in again, no retry, nothing cleared', async () => {
    requestMock.mockResolvedValue({ status: 'unauthorized' })
    openDialog()
    confirmFully()
    await act(async () => fireEvent.click(confirmButton()))
    expect(screen.getByRole('alert').textContent).toBe(ACCOUNT_DELETION_MESSAGES.unauthorized)
    expect(confirmButton().hasAttribute('disabled')).toBe(true)
    expect(clearLocalSessionMock).not.toHaveBeenCalled()
  })

  it.each(['data_not_deleted', 'account_not_closed', 'unknown'] as const)(
    'failure (%s): honest message, still signed in, retry allowed and can complete',
    async (stage) => {
      requestMock.mockResolvedValueOnce({ status: 'failed', stage }).mockResolvedValueOnce({ status: 'completed' })
      openDialog()
      confirmFully()
      await act(async () => fireEvent.click(confirmButton()))
      expect(screen.getByRole('alert').textContent).toBe(ACCOUNT_DELETION_MESSAGES[stage])
      expect(clearLocalSessionMock).not.toHaveBeenCalled()
      expect(toastSuccessMock).not.toHaveBeenCalled()
      const retry = screen.getByRole('button', { name: /try again/i })
      expect(retry.hasAttribute('disabled')).toBe(false)
      await act(async () => fireEvent.click(retry))
      expect(requestMock).toHaveBeenCalledTimes(2)
      expect(navigateMock).toHaveBeenCalledWith('/login', { replace: true })
    },
  )
})
