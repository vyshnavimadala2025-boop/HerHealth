// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest'
import { cleanup, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import TodaysEnvironment from '@/features/environmentalWellness/TodaysEnvironment'
import UpcomingTrackingPanel from '@/features/environmentalWellness/UpcomingTrackingPanel'
import TodaySnapshot from '@/features/lifestyleIntelligence/TodaySnapshot'
import EnvironmentalWellness from '@/features/lifestyleIntelligence/EnvironmentalWellness'
import LifestyleFactorsSection from '@/features/lifestyleIntelligence/LifestyleFactorsSection'
import LifestyleScore from '@/features/lifestyleIntelligence/LifestyleScore'
import type { SourceStatus } from '@/components/shared/dataStateText'
import { calculateSleepSummary } from '@/features/sleepIntelligence/sleepCalculations'
import { calculateNutritionSummary } from '@/features/nutritionCompanion/nutritionCalculations'
import { calculateStressRecoverySummary } from '@/features/stressRecovery/stressRecoveryCalculations'

/**
 * Environmental Wellness and Lifestyle Intelligence must distinguish
 * "SIRILA has no data source for this" from "you recorded zero", and must
 * only point users at tracking SIRILA genuinely supports.
 */

const TODAY = '2026-12-20'
const emptySleep = calculateSleepSummary([], TODAY)
const emptyNutrition = calculateNutritionSummary([], TODAY)
const emptyStress = calculateStressRecoverySummary([], TODAY)

function withRouter(node: React.ReactNode) {
  return render(<MemoryRouter>{node}</MemoryRouter>)
}

function linkHrefs(): string[] {
  return screen.getAllByRole('link').map((link) => link.getAttribute('href') ?? '')
}

function snapshotProps(sourceStatus: SourceStatus) {
  return {
    sleepStatus: sourceStatus,
    sleepSummary: emptySleep,
    nutritionStatus: sourceStatus,
    nutritionSummary: emptyNutrition,
    stressRecoveryStatus: sourceStatus,
    stressRecoverySummary: emptyStress,
  }
}

afterEach(() => {
  cleanup()
})

describe('Environmental Wellness — Today’s Environment', () => {
  it('shows no readings and no "Not tracked" placeholders, and says why', () => {
    withRouter(<TodaysEnvironment />)
    const text = document.body.textContent ?? ''
    expect(text).not.toMatch(/not (yet )?tracked/i)
    expect(screen.getByText('No live environmental readings')).toBeTruthy()
    expect(text).toMatch(/isn’t the same as zero/)
  })

  it('only links to tracking that SIRILA already supports', () => {
    withRouter(<TodaysEnvironment />)
    expect(linkHrefs().sort()).toEqual(
      ['/dashboard#checkin', '/nutrition-companion', '/sleep-intelligence', '/stress-recovery'].sort(),
    )
  })

  it('labels planned sections as not usable today, and no longer calls them AI', () => {
    withRouter(<UpcomingTrackingPanel />)
    expect(screen.getByText('Planned, not yet available')).toBeTruthy()
    expect(document.body.textContent).not.toMatch(/\bAI\b/)
  })
})

describe('Lifestyle Intelligence — untracked factors', () => {
  it('Today’s Snapshot lists untracked factors once, with no per-factor status', () => {
    withRouter(<TodaySnapshot status="ready" {...snapshotProps('ready')} />)
    const text = document.body.textContent ?? ''
    expect(text).not.toMatch(/not (yet )?tracked/i)
    expect(screen.getByText('Not recorded in SIRILA yet')).toBeTruthy()
    expect(screen.getByText('Movement')).toBeTruthy()
  })

  it('tracked factors with too little data say so and link to where they are logged', () => {
    withRouter(<TodaySnapshot status="ready" {...snapshotProps('ready')} />)
    expect(screen.getAllByText('Not enough data yet').length).toBe(3)
    expect(linkHrefs()).toEqual(expect.arrayContaining(['/sleep-intelligence', '/nutrition-companion', '/stress-recovery']))
  })

  it('a failed load reads as "Unavailable", never as an empty or zero value, and offers no log link', () => {
    withRouter(<TodaySnapshot status="ready" {...snapshotProps('error')} />)
    expect(screen.getAllByText('Unavailable').length).toBe(3)
    expect(screen.queryByRole('link')).toBeNull()
  })

  it('the Environmental Wellness section shows no readings and links to the full page', () => {
    withRouter(<EnvironmentalWellness />)
    expect(document.body.textContent).not.toMatch(/not (yet )?tracked/i)
    expect(screen.getByText('No environmental data is connected')).toBeTruthy()
    expect(linkHrefs()).toEqual(['/environmental-wellness'])
  })

  it('Lifestyle Factors keeps untracked factors out of the expandable progress cards', () => {
    withRouter(<LifestyleFactorsSection {...snapshotProps('ready')} />)
    expect(document.body.textContent).not.toMatch(/not (yet )?tracked/i)
    expect(screen.getAllByText('Not recorded in SIRILA yet')).toHaveLength(1)
    expect(screen.getByText('Exercise')).toBeTruthy()
  })
})

describe('Lifestyle Score — unavailable vs zero', () => {
  const scoreProps = {
    moodTrend: 'Limited data',
    energyTrend: 'Limited data',
    ...snapshotProps('ready'),
  } as const

  it('a failed check-in load shows "—", not 0%', () => {
    withRouter(<LifestyleScore status="error" consistencyScore={0} {...scoreProps} />)
    expect(screen.getByText('—')).toBeTruthy()
    expect(screen.getByText('Couldn’t load check-ins')).toBeTruthy()
    expect(screen.queryByText('0%')).toBeNull()
  })

  it('a real zero (loaded, no check-ins) still shows 0%', () => {
    withRouter(<LifestyleScore status="ready" consistencyScore={0} {...scoreProps} />)
    expect(screen.getByText('0%')).toBeTruthy()
  })
})
