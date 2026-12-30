// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { PriceLine } from './careboxUi'
import CareBoxBenefitCard from './CareBoxBenefitCard'
import CareBoxOrderTracking from './CareBoxOrderTracking'
import CareBoxPreferenceStepper from './CareBoxPreferenceStepper'
import { AdminCareBoxOrderDetail } from '../admin/AdminCareBoxOrders'
import { EXAMPLE_ORDERS, EXAMPLE_PACKAGES } from '../prototype/illustrativeData'
import CareBoxPrototypePage from '@/pages/CareBoxPrototypePage'

/**
 * CareBox Stage 2 prototype: the UI must never show unverified prices,
 * must fail closed on entitlement, and must not leak address, gift or
 * preference data to staff roles that do not need it (docs 03, 04, 07).
 */

afterEach(cleanup)

const shipped = EXAMPLE_ORDERS.find((o) => o.status === 'dispatched')!
const text = () => document.body.textContent ?? ''

describe('PriceLine', () => {
  it('shows no amount while the price is unverified', () => {
    render(<PriceLine price={{ verified: false }} />)
    expect(text()).toContain('Pricing will appear here once it')
    expect(text()).not.toMatch(/₹|\d/)
  })

  it('formats a verified INR price', () => {
    render(<PriceLine price={{ verified: true, amount: 499, currency: 'INR' }} />)
    expect(text()).toContain('₹')
    expect(text()).toContain('499')
  })

  it('every illustrative package is unpriced', () => {
    expect(EXAMPLE_PACKAGES.every((p) => !p.price.verified)).toBe(true)
  })
})

describe('CareBoxBenefitCard', () => {
  it('offers Claim only when the benefit is available', () => {
    const onAction = vi.fn()
    render(<CareBoxBenefitCard state={{ kind: 'available', packageName: 'Mini CareBox', periodStart: '2027-01-01' }} onAction={onAction} />)
    fireEvent.click(screen.getByRole('button', { name: 'Claim your CareBox' }))
    expect(onAction).toHaveBeenCalledWith('claim')
  })

  it.each([
    { kind: 'error' } as const,
    { kind: 'not_eligible' } as const,
    { kind: 'eligible_pending' } as const,
  ])('shows no Claim button for $kind', (state) => {
    render(<CareBoxBenefitCard state={state} />)
    expect(screen.queryByRole('button', { name: 'Claim your CareBox' })).toBeNull()
  })
})

describe('CareBoxOrderTracking', () => {
  it('shows the tracking reference when one is recorded', () => {
    render(<CareBoxOrderTracking order={shipped} />)
    expect(text()).toContain('EXAMPLE-TRACKING-REF')
  })

  it('shows a placeholder, not an invented reference, when none is recorded', () => {
    render(<CareBoxOrderTracking order={{ ...shipped, trackingRef: undefined, courier: undefined }} />)
    expect(text()).toContain('Tracking details will appear here once your box is dispatched.')
    expect(text()).not.toContain('Tracking reference')
  })
})

describe('AdminCareBoxOrderDetail role masking', () => {
  const gift = 'Happy birthday'
  const fullLine = shipped.address.lines[0]

  it('fulfilment sees the full address and gift message', () => {
    render(<AdminCareBoxOrderDetail order={shipped} role="carebox_fulfilment" giftMessage={gift} />)
    expect(text()).toContain(fullLine)
    expect(text()).toContain(gift)
  })

  it('support sees a masked address and no gift message', () => {
    render(<AdminCareBoxOrderDetail order={shipped} role="carebox_support" giftMessage={gift} />)
    expect(text()).not.toContain(fullLine)
    expect(text()).not.toContain(shipped.address.recipientName)
    expect(text()).not.toContain(gift)
    expect(text()).toContain('•••')
  })

  it('finance sees no address and no gift message', () => {
    render(<AdminCareBoxOrderDetail order={shipped} role="carebox_finance" giftMessage={gift} />)
    expect(text()).toContain('Not visible to this role.')
    expect(text()).not.toContain(fullLine)
    expect(text()).not.toContain(shipped.address.city)
    expect(text()).not.toContain(gift)
  })

  it.each(['carebox_fulfilment', 'carebox_support', 'carebox_finance'] as const)('%s never sees member preferences', (role) => {
    render(<AdminCareBoxOrderDetail order={shipped} role={role} />)
    expect(text()).toContain('Member preferences are never shown to staff.')
    expect(text()).not.toMatch(/Pad size|Chocolate|Food to leave out/)
  })

  it('status actions are disabled in the prototype', () => {
    render(<AdminCareBoxOrderDetail order={shipped} role="carebox_fulfilment" />)
    const actions = screen.getAllByRole('button').filter((b) => b.textContent && /deliver|fail/i.test(b.textContent))
    expect(actions.length).toBeGreaterThan(0)
    expect(actions.every((b) => (b as HTMLButtonElement).disabled)).toBe(true)
  })
})

describe('CareBoxPreferenceStepper', () => {
  const stepLabels = () => screen.getByRole('list', { name: 'Steps' }).textContent ?? ''

  it('the Wellness path skips the menstrual step and saves normalised preferences', () => {
    const onSave = vi.fn()
    render(<CareBoxPreferenceStepper allowedTiers={['mini']} onSave={onSave} />)
    expect(stepLabels()).toContain('Menstrual care')
    fireEvent.click(screen.getByLabelText('No, a Wellness box please'))
    expect(stepLabels()).not.toContain('Menstrual care')

    for (let i = 0; i < 10 && !screen.queryByRole('button', { name: 'Save preferences' }); i++) {
      fireEvent.click(screen.getByRole('button', { name: 'Next' }))
    }
    fireEvent.click(screen.getByRole('button', { name: 'Save preferences' }))
    expect(onSave).toHaveBeenCalledTimes(1)
    const [prefs] = onSave.mock.calls[0]
    expect(prefs.wantsMenstrualProducts).toBe(false)
    expect(prefs.menstrualProductTypes).toEqual([])
    expect(prefs.padSize).toBeNull()
    expect(prefs.packType).toBeNull()
  })

  it('every question offers an opt-out', () => {
    render(<CareBoxPreferenceStepper allowedTiers={['mini']} onSave={() => {}} />)
    expect(screen.getByLabelText('Decide later')).toBeTruthy()
  })
})

describe('CareBoxPrototypePage', () => {
  it('labels everything as illustrative and shows the flag states', () => {
    render(
      <MemoryRouter initialEntries={['/design-system/carebox']}>
        <CareBoxPrototypePage />
      </MemoryRouter>,
    )
    expect(text()).toContain('Illustrative example — not real data')
    expect(text()).toContain('disabled')
  })
})
