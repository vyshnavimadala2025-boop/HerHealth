import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { CheckCircle2, Loader2, UserX } from 'lucide-react'
import { toast } from 'sonner'
import { Button, buttonVariants } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  AlertDialog,
  AlertDialogTrigger,
  AlertDialogContent,
  AlertDialogHeader,
  AlertDialogFooter,
  AlertDialogTitle,
  AlertDialogDescription,
  AlertDialogAction,
  AlertDialogCancel,
} from '@/components/ui/alert-dialog'
import { requestAccountDeletion } from '@/features/account/accountDeletionService'
import type { AccountDeletionResult } from '@/features/account/accountDeletionService'
import {
  ACCOUNT_DELETION_MESSAGES,
  DELETE_ACCOUNT_CONFIRMATION_PHRASE,
  isDeleteAccountConfirmed,
} from '@/features/account/accountDeletionCopy'
import { clearLocalSession } from '@/features/auth/authService'
import { clearBaseline } from '@/features/interactionIntelligence/baselineStore'
import { resetInteractionIntelligenceConsent } from '@/features/interactionIntelligence/consent'

type DialogState =
  | { kind: 'idle' }
  | { kind: 'deleting' }
  | { kind: 'completed' }
  | { kind: 'problem'; message: string; canRetry: boolean }

function problemFor(result: Exclude<AccountDeletionResult, { status: 'completed' }>): DialogState {
  if (result.status === 'admin_role_present') {
    return { kind: 'problem', message: ACCOUNT_DELETION_MESSAGES.admin_role_present, canRetry: false }
  }
  if (result.status === 'unauthorized') {
    return { kind: 'problem', message: ACCOUNT_DELETION_MESSAGES.unauthorized, canRetry: false }
  }
  return { kind: 'problem', message: ACCOUNT_DELETION_MESSAGES[result.stage], canRetry: true }
}

/**
 * Permanent, self-service account deletion. Two independent confirmations
 * (an acknowledgement checkbox and a typed phrase) are required before the
 * request can be sent. Completion is only shown after the server confirms
 * it; afterwards this device's session and local SIRILA data are cleared.
 */
function DeleteAccountDialog() {
  const navigate = useNavigate()
  const [open, setOpen] = useState(false)
  const [acknowledged, setAcknowledged] = useState(false)
  const [confirmText, setConfirmText] = useState('')
  const [state, setState] = useState<DialogState>({ kind: 'idle' })

  const busy = state.kind === 'deleting' || state.kind === 'completed'
  const retryBlocked = state.kind === 'problem' && !state.canRetry
  const canConfirm = isDeleteAccountConfirmed(confirmText, acknowledged) && !busy && !retryBlocked

  const resetState = () => {
    setAcknowledged(false)
    setConfirmText('')
    setState({ kind: 'idle' })
  }

  const finishSignedOut = async () => {
    try {
      await clearLocalSession()
    } catch {
      // The login no longer exists; a local clean-up error must not hide that.
    }
    try {
      clearBaseline()
      resetInteractionIntelligenceConsent()
    } catch {
      // Non-fatal, as in useLogout.
    }
    toast.success('Your SIRILA account has been permanently deleted.')
    navigate('/login', { replace: true })
  }

  const handleDelete = async () => {
    if (!canConfirm) return
    setState({ kind: 'deleting' })
    const result = await requestAccountDeletion()
    if (result.status === 'completed') {
      setState({ kind: 'completed' })
      await finishSignedOut()
      return
    }
    setState(problemFor(result))
  }

  return (
    <AlertDialog
      open={open}
      onOpenChange={(next) => {
        if (busy) return
        setOpen(next)
        if (!next) resetState()
      }}
    >
      <AlertDialogTrigger asChild>
        <Button type="button" variant="destructive" className="w-full sm:w-auto">
          <UserX />
          Delete account
        </Button>
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Permanently delete your SIRILA account?</AlertDialogTitle>
          <AlertDialogDescription>
            This closes your account and deletes your login, profile, all of your wellness data,
            uploaded images and the feedback you have sent us. It cannot be undone, and deleted
            data cannot be recovered. Consider exporting your data from Reports first.
          </AlertDialogDescription>
        </AlertDialogHeader>

        {state.kind === 'completed' ? (
          <p role="status" className="flex items-center gap-2 text-sm">
            <CheckCircle2 className="size-4 text-primary" aria-hidden="true" />
            Your account has been deleted. Signing you out…
          </p>
        ) : (
          <>
            <p className="text-caption text-muted-foreground">
              Administrator accounts can’t be deleted here. An administrator’s role must be
              removed by another administrator first, and the last administrator can never be
              removed.
            </p>

            <div className="flex items-start gap-3 rounded-lg border border-border p-3">
              <Checkbox
                id="delete-account-ack"
                checked={acknowledged}
                onCheckedChange={(checked) => setAcknowledged(checked === true)}
                disabled={busy}
              />
              <Label htmlFor="delete-account-ack" className="text-sm font-normal leading-snug">
                I understand that my account and all of my SIRILA data will be permanently deleted
                and cannot be recovered.
              </Label>
            </div>

            <div className="flex flex-col gap-1.5">
              <Label htmlFor="delete-account-confirm">
                Type {DELETE_ACCOUNT_CONFIRMATION_PHRASE} to confirm
              </Label>
              <Input
                id="delete-account-confirm"
                value={confirmText}
                onChange={(event) => setConfirmText(event.target.value)}
                disabled={busy}
                autoComplete="off"
              />
            </div>
          </>
        )}

        {state.kind === 'deleting' && (
          <p role="status" className="text-caption text-muted-foreground">
            Deleting your account. Please keep this page open…
          </p>
        )}
        {state.kind === 'problem' && (
          <p role="alert" className="text-caption text-destructive">
            {state.message}
          </p>
        )}

        <AlertDialogFooter>
          <AlertDialogCancel disabled={busy}>Cancel</AlertDialogCancel>
          <AlertDialogAction
            onClick={(event) => {
              event.preventDefault()
              void handleDelete()
            }}
            disabled={!canConfirm}
            className={buttonVariants({ variant: 'destructive' })}
          >
            {state.kind === 'deleting' && <Loader2 className="animate-spin" aria-hidden="true" />}
            {state.kind === 'deleting'
              ? 'Deleting account…'
              : state.kind === 'problem' && state.canRetry
                ? 'Try again'
                : 'Delete my account permanently'}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}

export default DeleteAccountDialog
