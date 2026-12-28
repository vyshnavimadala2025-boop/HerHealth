import { CloudSun, HeartPulse, Droplets, Moon, SunMedium, Thermometer, Waves, Wind, Apple } from 'lucide-react'
import NextStepTile from '@/components/shared/NextStepTile'
import UntrackedFactorsPanel, { type UntrackedFactor } from '@/components/shared/UntrackedFactorsPanel'

/**
 * Reading these values (air quality, temperature, humidity, UV index,
 * weather) honestly would require a new external data integration, which
 * this presentation-layer-only feature deliberately doesn't add without
 * separate approval. So no reading is shown at all — not a "Not yet
 * tracked" reading card per factor, which looked like an empty dashboard
 * and could be mistaken for zero. The factors are listed once as calm,
 * educational context, followed by the things SIRILA genuinely lets the
 * user record today (all backed by existing tables and pages).
 */
const ENVIRONMENT_FACTORS: UntrackedFactor[] = [
  {
    key: 'air-quality',
    icon: Wind,
    label: 'Air Quality',
    caption: 'Fresh air and good ventilation can support overall comfort.',
  },
  {
    key: 'temperature',
    icon: Thermometer,
    label: 'Temperature',
    caption: 'A comfortable temperature can support rest and focus.',
  },
  {
    key: 'humidity',
    icon: Droplets,
    label: 'Humidity',
    caption: 'Comfortable humidity levels can support general ease.',
  },
  {
    key: 'uv-index',
    icon: SunMedium,
    label: 'UV Index',
    caption: 'Being mindful of sun exposure is part of everyday outdoor time.',
  },
  {
    key: 'weather-feel',
    icon: CloudSun,
    label: 'Weather Feel',
    caption: 'Weather can gently influence mood, energy, and routine.',
  },
]

/** Existing SIRILA features that genuinely record related everyday factors. */
const TRACKABLE_TODAY = [
  {
    key: 'checkin',
    icon: HeartPulse,
    label: 'Daily Check-In',
    description: 'Mood, energy, and wellbeing',
    href: '/dashboard#checkin',
  },
  {
    key: 'sleep',
    icon: Moon,
    label: 'Sleep Intelligence',
    description: 'Sleep duration and quality',
    href: '/sleep-intelligence',
  },
  {
    key: 'nutrition',
    icon: Apple,
    label: 'Nutrition Companion',
    description: 'Meals and hydration',
    href: '/nutrition-companion',
  },
  {
    key: 'stress',
    icon: Waves,
    label: 'Stress & Recovery',
    description: 'Stress and recovery levels',
    href: '/stress-recovery',
  },
]

/** Section 1 — an honest overview of environmental context, and what can be recorded today. */
function TodaysEnvironment() {
  return (
    <section className="flex flex-col gap-4">
      <div className="rounded-2xl border border-border bg-gradient-to-br from-support/25 to-transparent p-5">
        <p className="text-caption font-medium tracking-wide text-primary uppercase">Today&apos;s Environment</p>
        <h2 className="font-display text-lg text-foreground">Your surroundings, in context</h2>
        <p className="text-caption text-muted-foreground">
          General, educational context about your surroundings — never an alarming reading.
        </p>
      </div>

      <UntrackedFactorsPanel
        title="No live environmental readings"
        description="SIRILA doesn’t connect to weather, air-quality, or location services, so it can’t show readings for your area. Nothing here is a measurement — and an empty reading isn’t the same as zero."
        factors={ENVIRONMENT_FACTORS}
      />

      <div className="flex flex-col gap-3">
        <div>
          <h3 className="font-display text-base text-foreground">What you can record today</h3>
          <p className="text-caption text-muted-foreground">
            These everyday factors are already part of SIRILA, and private to your account.
          </p>
        </div>
        <div className="flex flex-wrap gap-3">
          {TRACKABLE_TODAY.map((item) => (
            <NextStepTile
              key={item.key}
              icon={item.icon}
              label={item.label}
              description={item.description}
              href={item.href}
              accentClassName="bg-lavender text-lavender-foreground"
            />
          ))}
        </div>
      </div>
    </section>
  )
}

export default TodaysEnvironment
