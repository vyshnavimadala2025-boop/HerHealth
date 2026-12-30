import { Gift, Lock, PackageCheck, ShieldCheck, Sparkles } from 'lucide-react'
import { MEMBER_PREFERENCE_ACCESS } from './careboxCopy'
import { Button } from '@/components/ui/button'
import CareBoxGiftVisual from '../visuals/CareBoxGiftVisual'
import { CATEGORY_LABEL, type CareBoxPackage } from '../types'
import { Panel, TierChip } from './careboxUi'

export type LandingCta = 'none' | 'sign_in' | 'see_plans' | 'claim'

interface CareBoxLandingProps {
  packages: CareBoxPackage[]
  cta: LandingCta
  /** True while CareBox is not offered (payments paused / feature disabled). */
  notYetAvailable: boolean
  onViewPackage?: (slug: CareBoxPackage['slug']) => void
  onCta?: () => void
}

const CTA_LABEL: Record<Exclude<LandingCta, 'none'>, string> = {
  sign_in: 'Sign in to check eligibility',
  see_plans: 'See SIRILA plans',
  claim: 'Claim your CareBox',
}

const BENEFITS = [
  { icon: Sparkles, title: 'Thoughtfully curated', body: 'A small set of everyday essentials, chosen with care.' },
  { icon: Gift, title: 'Shaped by your choices', body: 'Tell us what suits you. Every question is optional.' },
  // Packaging and labelling wording awaits the regulatory and tax-invoice review (doc 09 §8); no discretion promise yet.
  { icon: PackageCheck, title: 'Packaging under review', body: 'We’re reviewing packaging and labelling before launch, and will describe it here once it’s confirmed.' },
  { icon: ShieldCheck, title: 'Sealed products', body: 'Products are planned to arrive in their original sealed packaging, with batch and expiry recorded.' },
]

/** CareBox landing (doc 03 §3.1). */
function CareBoxLanding({ packages, cta, notYetAvailable, onViewPackage, onCta }: CareBoxLandingProps) {
  const sample = packages.find((p) => p.slug === 'mini')
  return (
    <div className="flex flex-col gap-8">
      {/* Studio hero: blush-to-ivory light (deep rose in dark mode) behind the 3D gift box. */}
      <section className="relative isolate overflow-hidden rounded-3xl border border-blush px-6 py-10 text-foreground sm:px-10 sm:py-12 lg:py-14">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 -z-10"
          style={{
            background:
              'radial-gradient(60% 75% at 72% 58%, color-mix(in oklch, var(--background), white 35%) 0%, transparent 70%), linear-gradient(135deg, var(--blush) 0%, color-mix(in oklch, var(--blush), var(--background) 55%) 55%, var(--background) 100%)',
          }}
        />
        <div className="grid items-center gap-4 lg:grid-cols-[minmax(0,0.92fr)_minmax(0,1.08fr)] lg:gap-6">
          <div className="flex flex-col gap-4">
            <p className="eyebrow text-blush-foreground">SIRILA CareBox</p>
            <h1 className="font-display text-[clamp(2.25rem,6vw,3.75rem)] leading-[1.02] font-light tracking-[-0.02em]">
              A Little Care, Delivered to You.
            </h1>
            <p className="max-w-md text-body text-foreground/80">
              A thoughtfully curated box of menstrual care, comfort and personal care essentials, or a Wellness box
              without menstrual products, for SIRILA members, shaped by what you choose.
            </p>
            {notYetAvailable ? (
              <p className="w-fit rounded-full border border-foreground/20 bg-background/60 px-3 py-1 text-caption text-foreground/85">
                CareBox isn&apos;t available yet. We&apos;ll let you know when it is.
              </p>
            ) : (
              cta !== 'none' && (
                <Button size="lg" className="w-fit" onClick={onCta}>
                  {CTA_LABEL[cta]}
                </Button>
              )
            )}
          </div>
          {/* Below lg the box leads (visual order only; the headline stays first for screen readers). */}
          <CareBoxGiftVisual className="order-first -mx-5 w-[calc(100%+2.5rem)] max-w-none sm:mx-auto sm:w-full sm:max-w-[600px] lg:order-none lg:-my-10 lg:max-w-none" />
        </div>
      </section>

      {sample && (
        <Panel aria-labelledby="carebox-sample">
          <h2 id="carebox-sample" className="text-heading font-display text-foreground">What&apos;s inside</h2>
          <p className="text-caption text-muted-foreground">Sample contents — final items may vary.</p>
          <ul className="mt-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {sample.items.map((item) => (
              <li key={item.name} className="flex items-center justify-between gap-2 rounded-xl bg-muted/50 px-3 py-2 text-sm">
                <span className="text-foreground">{item.name}</span>
                <span className="text-caption text-muted-foreground">{CATEGORY_LABEL[item.category]}</span>
              </li>
            ))}
          </ul>
        </Panel>
      )}

      <section aria-labelledby="carebox-packages" className="flex flex-col gap-4">
        <h2 id="carebox-packages" className="text-heading font-display text-foreground">Choose your care</h2>
        <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {packages.map((pkg) => (
            <li key={pkg.slug} className="flex flex-col gap-3 rounded-2xl border border-border bg-card p-5 shadow-sm">
              <TierChip slug={pkg.slug}>{pkg.containsMenstrualProducts ? 'With menstrual care' : 'No menstrual products'}</TierChip>
              <h3 className="font-display text-xl text-foreground">{pkg.name}</h3>
              <p className="text-caption text-muted-foreground">{pkg.tagline}</p>
              <ul className="flex flex-col gap-1 text-sm text-foreground">
                {pkg.highlights.map((h) => (
                  <li key={h} className="flex gap-2">
                    <span aria-hidden="true" className="text-primary">·</span>
                    {h}
                  </li>
                ))}
              </ul>
              <Button variant="outline" className="mt-auto" onClick={() => onViewPackage?.(pkg.slug)} aria-label={`View details: ${pkg.name}`}>
                View details
              </Button>
            </li>
          ))}
        </ul>
      </section>

      <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {BENEFITS.map(({ icon: Icon, title, body }) => (
          <li key={title} className="flex gap-3 rounded-2xl border border-border bg-card p-4">
            <Icon className="mt-0.5 size-5 shrink-0 text-primary" aria-hidden="true" />
            <div>
              <p className="text-sm font-medium text-foreground">{title}</p>
              <p className="text-caption text-muted-foreground">{body}</p>
            </div>
          </li>
        ))}
      </ul>

      <Panel className="flex gap-3 bg-support/40" aria-label="Privacy">
        <Lock className="mt-0.5 size-5 shrink-0 text-support-foreground" aria-hidden="true" />
        <div className="text-sm text-foreground">
          <p className="font-medium">Your privacy comes first</p>
          <p className="text-muted-foreground">
            We never use your cycle or health tracking to choose products, and never use your CareBox answers for
            advertising. CareBox never includes medicines, supplements or treatments.
          </p>
          <p className="mt-2 text-muted-foreground">{MEMBER_PREFERENCE_ACCESS}</p>
        </div>
      </Panel>

      <Panel aria-labelledby="carebox-eligibility">
        <h2 id="carebox-eligibility" className="text-heading font-display text-foreground">Who can receive CareBox</h2>
        <p className="mt-1 text-body text-muted-foreground">
          CareBox will be an optional paid add-on for members with an active SIRILA plan.
          {notYetAvailable ? ' It isn’t offered yet, and no pricing has been set.' : ''}
        </p>
      </Panel>
    </div>
  )
}

export default CareBoxLanding
