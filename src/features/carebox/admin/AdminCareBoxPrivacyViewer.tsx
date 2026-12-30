import { useId, useState } from 'react'
import { LockKeyhole } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Panel } from '../components/careboxUi'
import { PREFERENCE_LABELS } from '../components/preferenceLabels'
import type { CareBoxPreferences } from '../model/preferences'

export const PRIVACY_REASON_MIN = 10

const label = (v: string) => PREFERENCE_LABELS[v] ?? v
const list = (values: readonly string[]) => (values.length ? values.map(label).join(', ') : 'None')
const one = (v: string | null) => (v ? label(v) : 'Not answered')

/**
 * Raw preference view for the privacy role only (doc 04 §2.2): case by case,
 * with a recorded reason. Nothing is shown until a reason is entered. In the
 * live service the reason, viewer, time and member are written to the audit
 * log before the answers are returned; the prototype records nothing.
 */
function AdminCareBoxPrivacyViewer({ preferences }: { preferences: CareBoxPreferences }) {
  const uid = useId()
  const [reason, setReason] = useState('')
  const [revealed, setRevealed] = useState(false)
  const canView = reason.trim().length >= PRIVACY_REASON_MIN

  return (
    <Panel aria-labelledby={`${uid}-title`}>
      <h2 id={`${uid}-title`} className="flex items-center gap-2 text-sm font-medium text-foreground">
        <LockKeyhole className="size-4" aria-hidden="true" />
        Raw preferences (logged access)
      </h2>
      <p className="mt-1 text-caption text-muted-foreground">
        The privacy role sees no order items, address or note. Each view of a member’s answers is recorded with your reason.
      </p>

      {!revealed ? (
        <form
          className="mt-3 flex flex-col gap-2"
          onSubmit={(e) => {
            e.preventDefault()
            if (canView) setRevealed(true)
          }}
        >
          <label className="flex flex-col gap-1 text-sm">
            <span className="font-medium text-foreground">Reason for viewing (required, recorded)</span>
            <input
              className="h-10 rounded-xl border border-input bg-card px-3 text-sm"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              aria-describedby={`${uid}-reason-hint`}
              maxLength={200}
            />
            <span id={`${uid}-reason-hint`} className="text-caption text-muted-foreground">
              At least {PRIVACY_REASON_MIN} characters, for example a support case reference.
            </span>
          </label>
          <Button type="submit" variant="outline" className="w-fit" disabled={!canView}>
            View preferences (logged)
          </Button>
        </form>
      ) : (
        <>
          <dl className="mt-3 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm">
            <dt className="text-muted-foreground">Menstrual products</dt>
            <dd className="text-foreground">
              {preferences.wantsMenstrualProducts === null ? 'Decide later' : preferences.wantsMenstrualProducts ? 'Yes' : 'No (Wellness box)'}
            </dd>
            <dt className="text-muted-foreground">Product types</dt>
            <dd className="text-foreground">{list(preferences.menstrualProductTypes)}</dd>
            <dt className="text-muted-foreground">Pad size</dt>
            <dd className="text-foreground">{one(preferences.padSize)}</dd>
            <dt className="text-muted-foreground">Pack</dt>
            <dd className="text-foreground">{one(preferences.packType)}</dd>
            <dt className="text-muted-foreground">Chocolate</dt>
            <dd className="text-foreground">{one(preferences.chocolate)}</dd>
            <dt className="text-muted-foreground">Food to leave out</dt>
            <dd className="text-foreground">
              {list(preferences.foodExclusions)}
              {preferences.foodExclusionsOther && ` · “${preferences.foodExclusionsOther}”`}
            </dd>
            <dt className="text-muted-foreground">Personal care to leave out</dt>
            <dd className="text-foreground">
              {list(preferences.personalCareExclusions)}
              {preferences.personalCareOther && ` · “${preferences.personalCareOther}”`}
            </dd>
          </dl>
          <p role="status" className="mt-3 text-caption text-muted-foreground">
            In the live service this view is recorded in the audit log with your reason. Prototype: nothing was recorded.
          </p>
        </>
      )}
    </Panel>
  )
}

export default AdminCareBoxPrivacyViewer
