import {
  Armchair,
  Car,
  CloudSun,
  DoorOpen,
  Droplets,
  Monitor,
  SunMedium,
  Thermometer,
  Volume2,
  Wind,
} from 'lucide-react'
import { Link } from 'react-router-dom'
import UntrackedFactorsPanel, { type UntrackedFactor } from '@/components/shared/UntrackedFactorsPanel'

/**
 * Environmental signals (weather, air quality, UV, noise, and so on)
 * would require a new external data integration that this presentation-
 * layer-only feature deliberately doesn't add, and nothing in SIRILA's
 * schema records them. They're listed once as calm educational context
 * under a plain explanation (UntrackedFactorsPanel) — never as reading
 * cards, never an invented value, never an alarming warning.
 */
const ENVIRONMENTAL_FACTORS: UntrackedFactor[] = [
  {
    key: 'air-quality',
    icon: Wind,
    label: 'Air Quality',
    caption: 'Indoor air quality can be supported by ventilation and fresh air.',
  },
  {
    key: 'weather',
    icon: CloudSun,
    label: 'Weather',
    caption: 'Weather can gently influence mood, energy, and routine.',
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
    key: 'uv-exposure',
    icon: SunMedium,
    label: 'UV Exposure',
    caption: 'Being mindful of sun exposure is part of everyday outdoor time.',
  },
  {
    key: 'noise-level',
    icon: Volume2,
    label: 'Noise Level',
    caption: 'A calmer sound environment can support focus and relaxation.',
  },
  {
    key: 'travel-frequency',
    icon: Car,
    label: 'Travel Frequency',
    caption: 'Frequent travel can shift routine, sleep, and rest.',
  },
  {
    key: 'sitting-duration',
    icon: Armchair,
    label: 'Sitting Duration',
    caption: 'Breaking up long sitting periods can support comfort and movement.',
  },
  {
    key: 'workspace-comfort',
    icon: Monitor,
    label: 'Workspace Comfort',
    caption: 'A comfortable, well-set-up workspace can support ease and focus.',
  },
  {
    key: 'indoor-outdoor-time',
    icon: DoorOpen,
    label: 'Indoor vs Outdoor Time',
    caption: 'A mix of indoor and outdoor time can support overall wellbeing.',
  },
]

function EnvironmentalWellness() {
  return (
    <section className="flex flex-col gap-4">
      <div>
        <h2 className="font-display text-lg text-foreground">Environmental Wellness</h2>
        <p className="text-caption text-muted-foreground">
          General, educational context about your surroundings — never an alarming reading.
        </p>
      </div>
      <UntrackedFactorsPanel
        title="No environmental data is connected"
        description="SIRILA doesn’t connect to weather, air-quality, or location services, and doesn’t have a way to log these yet — so no readings are shown. This is everyday context, not a measurement."
        factors={ENVIRONMENTAL_FACTORS}
        columnsClassName="lg:grid-cols-4"
        footer={
          <Link
            to="/environmental-wellness"
            className="w-fit text-caption font-medium text-primary underline-offset-4 hover:underline"
          >
            Explore Environmental Wellness →
          </Link>
        }
      />
    </section>
  )
}

export default EnvironmentalWellness
