import { useState } from 'react'
import { Loader2, Trash2 } from 'lucide-react'
import { toast } from 'sonner'
import { Button, buttonVariants } from '@/components/ui/button'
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
import { DELETE_ALL_CONFIRMATION_PHRASE, isDeleteAllConfirmed } from '@/features/dataPrivacy/types'
import { WELLNESS_DATA_KEPT, WELLNESS_DATA_REMOVED } from '@/features/dataPrivacy/wellnessDeletionCopy'

interface DeleteAllDataDialogProps {
  onConfirmDeleteAll: () => Promise<void>
  /** Called after the server confirms deletion. */
  onDeleted?: () => void
}

/**
 * Master "delete all my wellness data" action. Requires typing the exact
 * confirmation phrase before the confirm button enables. The server deletes
 * everything in one transaction, so the result is all or nothing: on
 * failure nothing was deleted, the dialog stays open, and retrying is safe.
 * Success is only reported after the server confirms it.
 */
function DeleteAllDataDialog({ onConfirmDeleteAll, onDeleted }: DeleteAllDataDialogProps) {
  const [open, setOpen] = useState(false)
  const [confirmText, setConfirmText] = useState('')
  const [isDeleting, setIsDeleting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const canConfirm = isDeleteAllConfirmed(confirmText) && !isDeleting

  const resetState = () => {
    setConfirmText('')
    setError(null)
  }

  const handleDelete = async () => {
    if (!canConfirm) return
    setIsDeleting(true)
    setError(null)
    try {
      await onConfirmDeleteAll()
      toast.success('All your SIRILA wellness data has been deleted. Your account is still active.')
      setOpen(false)
      resetState()
      onDeleted?.()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong. Nothing was deleted — please try again.')
    } finally {
      setIsDeleting(false)
    }
  }

  return (
    <AlertDialog
      open={open}
      onOpenChange={(next) => {
        if (isDeleting) return
        setOpen(next)
        if (!next) resetState()
      }}
    >
      <AlertDialogTrigger asChild>
        <Button type="button" variant="destructive">
          <Trash2 />
          Delete All My Wellness Data
        </Button>
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Delete all your wellness data?</AlertDialogTitle>
          <AlertDialogDescription>
            This permanently deletes all of your recorded wellness data at once. It cannot be
            undone. Consider exporting your data from Reports first.
          </AlertDialogDescription>
        </AlertDialogHeader>

        <div className="flex flex-col gap-3 text-sm">
          <div>
            <p className="font-medium">What will be deleted</p>
            <ul className="mt-1 list-disc pl-5 text-caption text-muted-foreground">
              {WELLNESS_DATA_REMOVED.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          </div>
          <div>
            <p className="font-medium">What stays</p>
            <ul className="mt-1 list-disc pl-5 text-caption text-muted-foreground">
              {WELLNESS_DATA_KEPT.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          </div>
          <p className="text-caption text-muted-foreground">
            To close your account and login entirely, use “Delete account” in the Account section.
          </p>
        </div>

        <div className="flex flex-col gap-1.5">
          <Label htmlFor="delete-all-confirm">Type {DELETE_ALL_CONFIRMATION_PHRASE} to confirm</Label>
          <Input
            id="delete-all-confirm"
            value={confirmText}
            onChange={(event) => setConfirmText(event.target.value)}
            aria-describedby="delete-all-confirm-hint"
            disabled={isDeleting}
            autoComplete="off"
          />
          <p id="delete-all-confirm-hint" className="text-caption text-muted-foreground">
            This confirms you understand this cannot be undone.
          </p>
        </div>

        {error && (
          <p role="alert" className="text-caption text-destructive">
            {error}
          </p>
        )}

        <AlertDialogFooter>
          <AlertDialogCancel disabled={isDeleting}>Cancel</AlertDialogCancel>
          <AlertDialogAction
            onClick={(event) => {
              event.preventDefault()
              void handleDelete()
            }}
            disabled={!canConfirm}
            className={buttonVariants({ variant: 'destructive' })}
          >
            {isDeleting && <Loader2 className="animate-spin" aria-hidden="true" />}
            {isDeleting ? 'Deleting…' : 'Delete wellness data permanently'}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}

export default DeleteAllDataDialog
