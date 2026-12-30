import { useEffect, useId, useRef, useState, type ReactNode } from 'react'
import { Lock } from 'lucide-react'
import { Button, buttonVariants } from '@/components/ui/button'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@/components/ui/alert-dialog'
import { cn } from '@/lib/utils'
import {
  CHOCOLATE_OPTIONS,
  EMPTY_PREFERENCES,
  FOOD_EXCLUSIONS,
  GIFT_MESSAGE_LIMIT,
  MENSTRUAL_PRODUCT_TYPES,
  PACK_TYPES,
  PAD_SIZES,
  PERSONAL_CARE_EXCLUSIONS,
  PREFERENCE_TEXT_LIMIT,
  normalisePreferences,
  preferenceSteps,
  type CareBoxPreferences,
  type PackageTier,
  type PreferenceStep,
} from '../model/preferences'
import { MEMBER_PREFERENCE_ACCESS, NO_HEALTH_DETAILS_HINT } from './careboxCopy'

const LABELS: Record<string, string> = {
  pads: 'Pads',
  liners: 'Panty liners',
  regular: 'Regular',
  large: 'Large',
  extra_large: 'Extra-large',
  day: 'Day',
  night: 'Night',
  mixed: 'Mixed',
  milk: 'Milk chocolate',
  dark: 'Dark chocolate',
  none: 'No chocolate',
  nuts: 'Tree nuts',
  peanuts: 'Peanuts',
  dairy: 'Dairy',
  gluten: 'Gluten',
  soy: 'Soy',
  egg: 'Egg',
  fragrance: 'Fragrance',
  alcohol_based: 'Alcohol-based',
  mini: 'Mini CareBox',
  comfort: 'Comfort CareBox',
  signature: 'Signature CareBox',
}

const STEP_TITLE: Record<PreferenceStep, string> = {
  box_type: 'Your box',
  menstrual: 'Menstrual care',
  treats: 'Treats',
  personal_care: 'Personal care',
  package: 'Package',
}

interface StepperProps {
  initial?: CareBoxPreferences
  /** Tiers the member's benefit covers; decided server-side. */
  allowedTiers: PackageTier[]
  onSave: (prefs: CareBoxPreferences, personalNote: string) => void
  onDelete?: () => void
}

function Choice({ name, value, checked, onChange, type = 'radio', children }: {
  name: string
  value: string
  checked: boolean
  onChange: () => void
  type?: 'radio' | 'checkbox'
  children: ReactNode
}) {
  return (
    <label
      className={cn(
        'flex cursor-pointer items-center gap-3 rounded-xl border px-3.5 py-2.5 text-sm transition-colors',
        'has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-ring',
        checked ? 'border-primary bg-accent text-accent-foreground' : 'border-border bg-card text-foreground hover:bg-muted/60',
      )}
    >
      <input type={type} name={name} value={value} checked={checked} onChange={onChange} className="size-4 accent-[var(--primary)]" />
      {children}
    </label>
  )
}

function Group({ legend, hint, children }: { legend: string; hint?: string; children: ReactNode }) {
  return (
    <fieldset className="flex flex-col gap-2">
      <legend className="mb-1 text-sm font-medium text-foreground">{legend}</legend>
      {hint && <p className="-mt-1 text-caption text-muted-foreground">{hint}</p>}
      <div className="grid gap-2 sm:grid-cols-2">{children}</div>
    </fieldset>
  )
}

/**
 * Preference selection (doc 03 §3.3). Every question is optional.
 * On each step change, focus moves to the step heading and a polite live
 * region announces "Step n of m: title" (WCAG 2.4.3, 4.1.3).
 */
function CareBoxPreferenceStepper({ initial = EMPTY_PREFERENCES, allowedTiers, onSave, onDelete }: StepperProps) {
  const uid = useId()
  const [prefs, setPrefs] = useState<CareBoxPreferences>(initial)
  const [personalNote, setPersonalNote] = useState('')
  const [index, setIndex] = useState(0)
  const steps = preferenceSteps(prefs)
  const position = Math.min(index, steps.length - 1)
  const step = steps[position]
  const isLast = index >= steps.length - 1
  const stepLabel = `Step ${position + 1} of ${steps.length}: ${STEP_TITLE[step]}`
  const headingRef = useRef<HTMLHeadingElement>(null)
  // Nothing is announced or focused until the member first changes step.
  const [hasNavigated, setHasNavigated] = useState(false)
  const announcement = hasNavigated ? stepLabel : ''
  const goTo = (nextIndex: number) => {
    setHasNavigated(true)
    setIndex(nextIndex)
  }
  useEffect(() => {
    if (hasNavigated) headingRef.current?.focus()
  }, [index, hasNavigated])
  const set = <K extends keyof CareBoxPreferences>(key: K, value: CareBoxPreferences[K]) => setPrefs((p) => ({ ...p, [key]: value }))
  const toggle = <K extends 'menstrualProductTypes' | 'foodExclusions' | 'personalCareExclusions'>(key: K, value: CareBoxPreferences[K][number]) =>
    setPrefs((p) => {
      const list = p[key] as string[]
      return { ...p, [key]: list.includes(value) ? list.filter((v) => v !== value) : [...list, value] }
    })
  const radios = <T extends string>(name: keyof CareBoxPreferences, options: readonly T[], current: T | null) => (
    <>
      {options.map((o) => (
        <Choice key={o} name={`${uid}-${name}`} value={o} checked={current === o} onChange={() => set(name, o as never)}>
          {LABELS[o]}
        </Choice>
      ))}
      <Choice name={`${uid}-${name}`} value="" checked={current === null} onChange={() => set(name, null as never)}>
        Prefer not to say
      </Choice>
    </>
  )

  const next = () => (isLast ? onSave(normalisePreferences(prefs), personalNote.trim().slice(0, GIFT_MESSAGE_LIMIT)) : goTo(index + 1))
  const freeTextHintId = `${uid}-no-health`

  return (
    <div className="flex flex-col gap-5">
      <h1 className="font-display text-2xl text-foreground">Your CareBox preferences</h1>
      <div className="flex gap-3 rounded-2xl border border-border bg-support/40 p-4 text-sm">
        <Lock className="mt-0.5 size-4 shrink-0 text-support-foreground" aria-hidden="true" />
        <div className="flex flex-col gap-1.5 text-foreground">
          <p>
            Every question is optional. We use your answers only to pack your box. We never use your cycle data to
            choose products, and never use these answers for advertising.
          </p>
          <p>{MEMBER_PREFERENCE_ACCESS}</p>
        </div>
      </div>

      <p role="status" aria-live="polite" className="sr-only">
        {announcement}
      </p>

      <ol className="flex flex-wrap gap-2" aria-label="Steps">
        {steps.map((s, i) => (
          <li
            key={s}
            aria-current={s === step ? 'step' : undefined}
            className={cn(
              'rounded-full px-3 py-1 text-caption',
              s === step ? 'bg-primary text-primary-foreground' : i < index ? 'bg-accent text-accent-foreground' : 'bg-muted text-muted-foreground',
            )}
          >
            {i + 1}. {STEP_TITLE[s]}
          </li>
        ))}
      </ol>

      <section aria-labelledby={`${uid}-title`} className="flex flex-col gap-5 rounded-2xl border border-border bg-card p-5 shadow-sm sm:p-6">
        <h2 id={`${uid}-title`} ref={headingRef} tabIndex={-1} className="font-display text-xl text-foreground outline-none">
          <span className="sr-only">{`Step ${position + 1} of ${steps.length}: `}</span>
          {STEP_TITLE[step]}
        </h2>

        {step === 'box_type' && (
          <fieldset className="flex flex-col gap-2">
            <legend className="mb-1 text-sm font-medium text-foreground">Would you like menstrual care products in your box?</legend>
            <Choice name={`${uid}-want`} value="yes" checked={prefs.wantsMenstrualProducts === true} onChange={() => set('wantsMenstrualProducts', true)}>
              Yes, please
            </Choice>
            <Choice name={`${uid}-want`} value="no" checked={prefs.wantsMenstrualProducts === false} onChange={() => set('wantsMenstrualProducts', false)}>
              No, a Wellness box please
            </Choice>
            <Choice name={`${uid}-want`} value="later" checked={prefs.wantsMenstrualProducts === null} onChange={() => set('wantsMenstrualProducts', null)}>
              Decide later
            </Choice>
          </fieldset>
        )}

        {step === 'menstrual' && (
          <>
            <Group legend="Product type" hint="Choose any.">
              {MENSTRUAL_PRODUCT_TYPES.map((t) => (
                <Choice key={t} type="checkbox" name={`${uid}-types`} value={t} checked={prefs.menstrualProductTypes.includes(t)} onChange={() => toggle('menstrualProductTypes', t)}>
                  {LABELS[t]}
                </Choice>
              ))}
            </Group>
            {prefs.menstrualProductTypes.includes('pads') && (
              <>
                <Group legend="Pad size">{radios('padSize', PAD_SIZES, prefs.padSize)}</Group>
                <Group legend="Pack">{radios('packType', PACK_TYPES, prefs.packType)}</Group>
              </>
            )}
          </>
        )}

        {step === 'treats' && (
          <>
            <Group legend="Chocolate">{radios('chocolate', CHOCOLATE_OPTIONS, prefs.chocolate)}</Group>
            <Group legend="Food to leave out" hint="Exclusions only — we never ask about medical conditions.">
              {FOOD_EXCLUSIONS.map((f) => (
                <Choice key={f} type="checkbox" name={`${uid}-food`} value={f} checked={prefs.foodExclusions.includes(f)} onChange={() => toggle('foodExclusions', f)}>
                  {LABELS[f]}
                </Choice>
              ))}
            </Group>
            <label className="flex flex-col gap-1 text-sm">
              <span className="font-medium text-foreground">Anything else to leave out? (optional)</span>
              <input
                className="h-10 rounded-xl border border-input bg-card px-3 text-sm"
                maxLength={PREFERENCE_TEXT_LIMIT}
                value={prefs.foodExclusionsOther}
                onChange={(e) => set('foodExclusionsOther', e.target.value)}
                aria-describedby={`${freeTextHintId}-food`}
              />
              <span id={`${freeTextHintId}-food`} className="text-caption text-muted-foreground">{NO_HEALTH_DETAILS_HINT}</span>
            </label>
            <p className="text-caption text-muted-foreground">
              We avoid items you exclude, but packaged foods may be made where allergens are handled. Check each label
              before eating.
            </p>
          </>
        )}

        {step === 'personal_care' && (
          <>
            <Group legend="Personal care to leave out">
              {PERSONAL_CARE_EXCLUSIONS.map((f) => (
                <Choice key={f} type="checkbox" name={`${uid}-pc`} value={f} checked={prefs.personalCareExclusions.includes(f)} onChange={() => toggle('personalCareExclusions', f)}>
                  {LABELS[f]}
                </Choice>
              ))}
            </Group>
            <label className="flex flex-col gap-1 text-sm">
              <span className="font-medium text-foreground">Anything else? (optional)</span>
              <input
                className="h-10 rounded-xl border border-input bg-card px-3 text-sm"
                maxLength={PREFERENCE_TEXT_LIMIT}
                value={prefs.personalCareOther}
                onChange={(e) => set('personalCareOther', e.target.value)}
                aria-describedby={`${freeTextHintId}-pc`}
              />
              <span id={`${freeTextHintId}-pc`} className="text-caption text-muted-foreground">{NO_HEALTH_DETAILS_HINT}</span>
            </label>
          </>
        )}

        {step === 'package' && (
          <>
            {prefs.wantsMenstrualProducts === false ? (
              <p className="rounded-xl bg-support/40 p-3 text-sm text-foreground">
                You&apos;ll receive the <strong>Wellness CareBox</strong>: care without menstrual products.
              </p>
            ) : (
              <Group legend="Preferred package" hint="Choose the box you’d like. You’ll see the price before you pay.">
                {allowedTiers.map((t) => (
                  <Choice key={t} name={`${uid}-tier`} value={t} checked={prefs.preferredTier === t} onChange={() => set('preferredTier', t)}>
                    {LABELS[t]}
                  </Choice>
                ))}
              </Group>
            )}
            {prefs.preferredTier === 'signature' && prefs.wantsMenstrualProducts !== false && (
              <label className="flex flex-col gap-1 text-sm">
                <span className="font-medium text-foreground">Personal note (optional)</span>
                <textarea
                  className="min-h-20 rounded-xl border border-input bg-card px-3 py-2 text-sm"
                  maxLength={GIFT_MESSAGE_LIMIT}
                  value={personalNote}
                  onChange={(e) => setPersonalNote(e.target.value)}
                  aria-describedby={`${uid}-note-hint`}
                />
                <span id={`${uid}-note-hint`} className="text-caption text-muted-foreground">
                  {personalNote.length}/{GIFT_MESSAGE_LIMIT} · Printed on a card in your own box. During the pilot,
                  CareBox can only be delivered to you.
                </span>
              </label>
            )}
            <p className="text-caption text-muted-foreground">You&apos;ll confirm your delivery address when you claim.</p>
          </>
        )}
      </section>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <Button variant="ghost" onClick={() => goTo(Math.max(0, index - 1))} disabled={index === 0}>
          Back
        </Button>
        <div className="flex gap-2">
          {!isLast && (
            <Button variant="outline" onClick={() => goTo(index + 1)}>
              Skip
            </Button>
          )}
          <Button onClick={next}>{isLast ? 'Save preferences' : 'Next'}</Button>
        </div>
      </div>

      {onDelete && (
        <AlertDialog>
          <AlertDialogTrigger asChild>
            <Button variant="link" className="w-fit px-0 text-destructive">
              Delete my CareBox preferences
            </Button>
          </AlertDialogTrigger>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Delete your CareBox preferences?</AlertDialogTitle>
              <AlertDialogDescription>
                This removes all your CareBox answers, including product choices, exclusions and notes. Orders you’ve
                already placed aren’t changed. You can set your preferences again at any time.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Keep my preferences</AlertDialogCancel>
              <AlertDialogAction className={buttonVariants({ variant: 'destructive' })} onClick={onDelete}>
                Delete preferences
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      )}
    </div>
  )
}

export default CareBoxPreferenceStepper
