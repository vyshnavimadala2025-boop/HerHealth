import { BellRing } from 'lucide-react'
import PageHeader from '@/components/shared/PageHeader'
import { useReminderPreferences } from '@/features/reminders/useReminderPreferences'
import ReminderPreferencesForm from '@/features/reminders/ReminderPreferencesForm'
import Main from '@/components/shared/Main'

/**
 * Preventive Reminders — a standalone destination over the EXISTING
 * reminder_preferences infrastructure, not a new reminder system.
 * useReminderPreferences() and ReminderPreferencesForm are the exact same
 * hook/component GoalsPage.tsx and PreventiveScreeningPlannerPage.tsx
 * already embed, now as their own first-class page instead of only
 * appearing inline on those two. ReminderPreferencesForm gained one small,
 * backward-compatible addition (an optional onRetry prop, unused by the
 * two existing embedded callers) so this page can offer a retry control on
 * load failure — no new service, no new table, no new calculation, no new
 * copy promising delivery: the captions state plainly that SIRILA cannot
 * send reminders of any kind yet (no push/email/SMS/in-app alerts).
 */
function PreventiveRemindersPage() {
  const { preferences, status, save, retry } = useReminderPreferences()

  return (
    <Main className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-6 p-4 py-8 animate-in fade-in duration-500 motion-reduce:animate-none sm:p-6">
      <div className="flex flex-col items-start gap-4">
        <div className="flex size-14 items-center justify-center rounded-full bg-accent text-accent-foreground">
          <BellRing className="size-6" aria-hidden="true" />
        </div>
        <PageHeader
          title="Preventive Reminders"
          description="Save which wellness activities you'd like to be reminded about, and on which days."
          captions={[
            "SIRILA can't send reminders yet — no push, email, SMS, or in-app alerts. Your choices are saved and will be used once reminders are available.",
            'These are wellness preferences, not medical reminders.',
          ]}
        />
      </div>

      <ReminderPreferencesForm status={status} preferences={preferences} onSave={save} onRetry={retry} />
    </Main>
  )
}

export default PreventiveRemindersPage
