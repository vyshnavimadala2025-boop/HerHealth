import { Link } from 'react-router-dom'
import { Hourglass } from 'lucide-react'

interface AiUnavailableNoticeProps {
  /** 'page' for the SIRILA Intelligence home; 'conversation' replaces the message composer. */
  variant?: 'page' | 'conversation'
}

/**
 * Honest status shown wherever SIRILA Intelligence chat would otherwise be
 * offered, while the 'aiConversation' feature is unavailable (central
 * feature-availability config). Replaces — never fakes — the chat: no
 * scripted or simulated replies are shown in its place.
 *
 * The emergency sentence below is reused verbatim from SIRILA's existing,
 * published Medical Disclaimer (MedicalDisclaimerPage.tsx) — it is not new
 * or modified emergency wording.
 */
function AiUnavailableNotice({ variant = 'page' }: AiUnavailableNoticeProps) {
  return (
    <div
      role="status"
      className="flex items-start gap-3 rounded-xl border border-dashed border-border bg-muted/30 px-4 py-3.5 text-caption text-muted-foreground"
    >
      <Hourglass className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden="true" />
      <div className="flex flex-col gap-1.5 leading-relaxed">
        <p>
          <strong className="font-medium text-foreground">Conversational AI is being prepared.</strong>{' '}
          {variant === 'conversation'
            ? 'New messages can’t be sent yet. This conversation is kept as it was, and you can still read it.'
            : 'SIRILA Intelligence isn’t able to chat yet. Anything you’ve already shared or saved here is kept and is still yours to view or delete.'}
        </p>
        <p>
          If you are experiencing a medical emergency, contact emergency services in your area immediately.{' '}
          <Link to="/medical-disclaimer" className="font-medium text-foreground underline underline-offset-4">
            Medical disclaimer
          </Link>
        </p>
      </div>
    </div>
  )
}

export default AiUnavailableNotice
