// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { PriceLine } from './careboxUi'
import CareBoxBenefitCard from './CareBoxBenefitCard'
import CareBoxClaimReview from './CareBoxClaimReview'
import CareBoxOrderTracking from './CareBoxOrderTracking'
import CareBoxPreferenceStepper from './CareBoxPreferenceStepper'
import { MEMBER_ADDRESS_ACCESS, MEMBER_PREFERENCE_ACCESS, NO_HEALTH_DETAILS_HINT, STAFF_PREFERENCE_NOTICE, SUPPORT_PENDING_NOTE } from './careboxCopy'
import { AdminCareBoxOrderDetail, AdminCareBoxOrderQueue } from '../admin/AdminCareBoxOrders'
import { AdminCareBoxProducts } from '../admin/AdminCareBoxCatalog'
import { AdminCareBoxInventory } from '../admin/AdminCareBoxOperations'
import { EXAMPLE_ORDERS, EXAMPLE_PACKAGES, EXAMPLE_PREFERENCES, EXAMPLE_PRODUCTS, EXAMPLE_QUEUE } from '../prototype/illustrativeData'
import CareBoxPrototypePage from '@/pages/CareBoxPrototypePage'

/**
 * CareBox Stage 2 prototype: the UI must never show unverified prices,
 * must match the paid add-on pilot (doc 01 §10.1), must fail closed on
 * eligibility, must describe staff access accurately (doc 04 §2.2), and
 * must meet the CareBox-scoped WCAG 2.1 AA fixes from the Stage 2 audit.
 */

afterEach(cleanup)

const shipped = EXAMPLE_ORDERS.find((o) => o.status === 'dispatched')!
const comfort = EXAMPLE_PACKAGES.find((p) => p.slug === 'comfort')!
const signatureOrder = { ...shipped, packageSlug: 'signature' as const, packageName: 'Signature CareBox' }
const text = () => document.body.textContent ?? ''

const renderPage = (screenKey: string) =>
  render(
    <MemoryRouter initialEntries={[`/design-system/carebox?screen=${screenKey}`]}>
      <CareBoxPrototypePage />
    </MemoryRouter>,
  )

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

describe('Paid add-on pilot copy (D1)', () => {
  it('the add-on card offers options and promises the price before payment', () => {
    const onAction = vi.fn()
    render(<CareBoxBenefitCard state={{ kind: 'addon_available' }} onAction={onAction} />)
    expect(text()).toContain('You’ll see the confirmed price before you pay.')
    fireEvent.click(screen.getByRole('button', { name: 'See CareBox options' }))
    expect(onAction).toHaveBeenCalledWith('buy')
  })

  it.each([{ kind: 'error' } as const, { kind: 'addon_not_on_sale' } as const, { kind: 'addon_area_unavailable' } as const, { kind: 'addon_limit_reached' } as const])(
    'offers no buy or claim action for $kind',
    (state) => {
      render(<CareBoxBenefitCard state={state} />)
      expect(screen.queryByRole('button')).toBeNull()
    },
  )

  it('the claim review never says the box is included or free', () => {
    render(<CareBoxClaimReview pkg={comfort} items={shipped.items} address={shipped.address} deliveryArea="unchecked" paymentsAvailable={false} />)
    expect(text()).not.toMatch(/Included with your plan|no extra charge|free/i)
    expect(text()).toContain('CareBox is an optional add-on to your plan.')
  })

  it('"Continue to payment" stays disabled and says why while payments are paused', () => {
    render(<CareBoxClaimReview pkg={comfort} items={shipped.items} address={shipped.address} deliveryArea="serviceable" paymentsAvailable={false} />)
    const cta = screen.getByRole('button', { name: 'Continue to payment' }) as HTMLButtonElement
    expect(cta.disabled).toBe(true)
    const reason = document.getElementById(cta.getAttribute('aria-describedby')!)!
    expect(reason.textContent).toContain('payments are paused. Nothing will be charged.')
  })

  it('an unserved pincode shows a clear state and blocks payment', () => {
    render(<CareBoxClaimReview pkg={comfort} items={shipped.items} address={shipped.address} deliveryArea="not_serviceable" paymentsAvailable />)
    expect(text()).toContain('We don’t deliver CareBox to this pincode yet')
    expect(text()).toContain('You won’t be charged.')
    expect((screen.getByRole('button', { name: 'Continue to payment' }) as HTMLButtonElement).disabled).toBe(true)
  })

  it('the benefit screen has no plan-included copy in the pilot section', () => {
    renderPage('benefit')
    const pilot = screen.getByRole('region', { name: 'Pilot: optional paid add-on' })
    expect(pilot.textContent).not.toMatch(/part of your plan|ready to claim|Claim your CareBox/i)
    expect(text()).not.toMatch(/part of your plan|ready to claim/i)
    expect(screen.getByRole('heading', { name: 'Later hybrid phase (not in the pilot)' })).toBeTruthy()
  })
})

describe('Privacy wording', () => {
  it('staff see accurate role-based access wording, not "never shown to staff"', () => {
    render(<AdminCareBoxOrderDetail order={shipped} role="carebox_fulfilment" />)
    expect(text()).toContain(STAFF_PREFERENCE_NOTICE)
    expect(STAFF_PREFERENCE_NOTICE).toMatch(/fulfilment, support or finance/)
    expect(STAFF_PREFERENCE_NOTICE).toMatch(/privacy role.*logged/)
    expect(text()).not.toContain('Member preferences are never shown to staff.')
  })

  it('members are told who can see their answers (landing and preferences)', () => {
    renderPage('landing')
    expect(text()).toContain(MEMBER_PREFERENCE_ACCESS)
    cleanup()
    render(<CareBoxPreferenceStepper allowedTiers={['mini']} onSave={() => {}} />)
    expect(text()).toContain(MEMBER_PREFERENCE_ACCESS)
  })

  it('the claim review says the address goes only to the delivery partner', () => {
    render(<CareBoxClaimReview pkg={comfort} items={shipped.items} address={shipped.address} deliveryArea="unchecked" paymentsAvailable={false} />)
    expect(text()).toContain(MEMBER_ADDRESS_ACCESS)
  })

  it('free-text fields ask for no health details and are linked to the hint', () => {
    render(<CareBoxPreferenceStepper allowedTiers={['mini']} onSave={() => {}} />)
    fireEvent.click(screen.getByRole('button', { name: 'Next' }))
    fireEvent.click(screen.getByRole('button', { name: 'Next' }))
    const food = screen.getByRole('textbox', { name: /Anything else to leave out/ })
    expect(document.getElementById(food.getAttribute('aria-describedby')!)!.textContent).toBe(NO_HEALTH_DETAILS_HINT)
    fireEvent.click(screen.getByRole('button', { name: 'Next' }))
    const pc = screen.getByRole('textbox', { name: /Anything else\? \(optional\)/ })
    expect(document.getElementById(pc.getAttribute('aria-describedby')!)!.textContent).toBe(NO_HEALTH_DETAILS_HINT)
  })

  it('the landing page makes no unreviewed discreet-delivery promise', () => {
    renderPage('landing')
    expect(text()).not.toMatch(/Discreet delivery|nothing printed about what/i)
  })
})

describe('AdminCareBoxOrderDetail role masking and personal note (D2)', () => {
  const note = 'Example personal note'
  const fullLine = shipped.address.lines[0]

  it('fulfilment sees the full address and the personal note card on a Signature order', () => {
    render(<AdminCareBoxOrderDetail order={signatureOrder} role="carebox_fulfilment" personalNote={note} />)
    expect(text()).toContain(fullLine)
    expect(text()).toContain(`Personal note card (member’s own box): “${note}”`)
    expect(text()).not.toMatch(/gift/i)
  })

  it('never shows a note on a non-Signature order, even if one is passed', () => {
    render(<AdminCareBoxOrderDetail order={shipped} role="carebox_fulfilment" personalNote={note} />)
    expect(shipped.packageSlug).toBe('comfort')
    expect(text()).not.toContain(note)
  })

  it('support sees a masked address and no note', () => {
    render(<AdminCareBoxOrderDetail order={signatureOrder} role="carebox_support" personalNote={note} />)
    expect(text()).not.toContain(fullLine)
    expect(text()).not.toContain(shipped.address.recipientName)
    expect(text()).not.toContain(note)
    expect(text()).toContain('•••')
  })

  it('finance sees no address and no note', () => {
    render(<AdminCareBoxOrderDetail order={signatureOrder} role="carebox_finance" personalNote={note} />)
    expect(text()).toContain('Not visible to this role.')
    expect(text()).not.toContain(fullLine)
    expect(text()).not.toContain(shipped.address.city)
    expect(text()).not.toContain(note)
  })

  it.each(['carebox_fulfilment', 'carebox_support', 'carebox_finance'] as const)('%s never sees raw preference answers', (role) => {
    render(<AdminCareBoxOrderDetail order={shipped} role={role} />)
    expect(text()).not.toMatch(/Pad size|Chocolate|Food to leave out/)
  })

  it('status actions are disabled, described, and shown only to fulfilment', () => {
    render(<AdminCareBoxOrderDetail order={shipped} role="carebox_fulfilment" />)
    const actions = screen.getAllByRole('button').filter((b) => /deliver|fail/i.test(b.textContent ?? ''))
    expect(actions.length).toBeGreaterThan(0)
    for (const b of actions) {
      expect((b as HTMLButtonElement).disabled).toBe(true)
      expect(document.getElementById(b.getAttribute('aria-describedby')!)!.textContent).toMatch(/not connected/)
    }
    cleanup()
    render(<AdminCareBoxOrderDetail order={shipped} role="carebox_support" />)
    expect(screen.queryAllByRole('button')).toHaveLength(0)
    expect(text()).toContain("Support can't change order status.")
  })

  it('the prototype passes a note only for the Signature order', () => {
    renderPage('admin-orders')
    expect(text()).not.toContain('Example personal note')
    fireEvent.click(screen.getByRole('button', { name: 'CB-EXAMPLE3' }))
    expect(text()).toContain('Example personal note')
  })
})

describe('Privacy role (doc 04 §2.2)', () => {
  it('sees no order items, address, note or status — only the reason-gated viewer', () => {
    render(<AdminCareBoxOrderDetail order={signatureOrder} role="carebox_privacy" personalNote="Example personal note" preferences={EXAMPLE_PREFERENCES} />)
    expect(text()).not.toContain(shipped.address.lines[0])
    expect(text()).not.toContain(shipped.address.city)
    expect(text()).not.toContain('Example personal note')
    expect(text()).not.toContain('Items (packing slip)')
    expect(text()).not.toMatch(/Status:/)
    expect(text()).toContain('Raw preferences (logged access)')
  })

  it('shows raw answers only after a recorded reason of at least 10 characters', () => {
    render(<AdminCareBoxOrderDetail order={shipped} role="carebox_privacy" preferences={EXAMPLE_PREFERENCES} />)
    const view = screen.getByRole('button', { name: 'View preferences (logged)' }) as HTMLButtonElement
    expect(view.disabled).toBe(true)
    expect(text()).not.toContain('Pad size')

    const reason = screen.getByRole('textbox', { name: /Reason for viewing/ })
    fireEvent.change(reason, { target: { value: 'short' } })
    expect(view.disabled).toBe(true)
    fireEvent.change(reason, { target: { value: 'Support case EXAMPLE-101' } })
    expect(view.disabled).toBe(false)
    fireEvent.click(view)

    expect(text()).toContain('Pad size')
    expect(text()).toContain('Large')
    expect(text()).toContain('Tree nuts')
    expect(screen.getByRole('status').textContent).toMatch(/recorded in the audit log/)
  })

  it('the prototype role switch offers the privacy role', () => {
    renderPage('admin-orders')
    expect(screen.getByRole('option', { name: 'Privacy (logged access)' })).toBeTruthy()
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

  it('support does not fail silently while the channel is undecided', () => {
    render(<CareBoxOrderTracking order={shipped} />)
    const help = screen.getByRole('button', { name: /Need help with this order/ }) as HTMLButtonElement
    expect(help.disabled).toBe(true)
    expect(document.getElementById(help.getAttribute('aria-describedby')!)!.textContent).toBe(SUPPORT_PENDING_NOTE)
  })

  it('support works when a handler exists', () => {
    const onSupport = vi.fn()
    render(<CareBoxOrderTracking order={shipped} onSupport={onSupport} />)
    fireEvent.click(screen.getByRole('button', { name: /Need help with this order/ }))
    expect(onSupport).toHaveBeenCalled()
    expect(text()).not.toContain(SUPPORT_PENDING_NOTE)
  })

  it('the hybrid support action shows the pending note instead of a dead button', () => {
    render(<CareBoxBenefitCard state={{ kind: 'expired' }} />)
    expect(screen.queryByRole('button', { name: 'Contact support' })).toBeNull()
    expect(text()).toContain(SUPPORT_PENDING_NOTE)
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

  it('moves focus to the step heading and announces the step on Next, Skip and Back', () => {
    render(<CareBoxPreferenceStepper allowedTiers={['mini']} onSave={() => {}} />)
    const status = screen.getByRole('status')
    expect(status.textContent).toBe('')

    fireEvent.click(screen.getByRole('button', { name: 'Next' }))
    expect(status.textContent).toBe('Step 2 of 5: Menstrual care')
    expect(document.activeElement?.tagName).toBe('H2')
    expect(document.activeElement?.textContent).toBe('Step 2 of 5: Menstrual care')

    fireEvent.click(screen.getByRole('button', { name: 'Skip' }))
    expect(status.textContent).toBe('Step 3 of 5: Treats')
    expect(document.activeElement?.textContent).toBe('Step 3 of 5: Treats')

    fireEvent.click(screen.getByRole('button', { name: 'Back' }))
    expect(status.textContent).toBe('Step 2 of 5: Menstrual care')
    expect(document.activeElement?.tagName).toBe('H2')
  })

  it('names the personal note as the member’s own card, never a gift', () => {
    render(<CareBoxPreferenceStepper allowedTiers={['signature']} onSave={() => {}} />)
    for (let i = 0; i < 4; i++) fireEvent.click(screen.getByRole('button', { name: 'Next' }))
    fireEvent.click(screen.getByLabelText('Signature CareBox'))
    expect(screen.getByRole('textbox', { name: /Personal note \(optional\)/ })).toBeTruthy()
    expect(text()).toContain('Printed on a card in your own box.')
    expect(text()).not.toMatch(/gift/i)
  })

  it('asks for confirmation before deleting preferences', () => {
    const onDelete = vi.fn()
    render(<CareBoxPreferenceStepper allowedTiers={['mini']} onSave={() => {}} onDelete={onDelete} />)
    fireEvent.click(screen.getByRole('button', { name: 'Delete my CareBox preferences' }))
    expect(onDelete).not.toHaveBeenCalled()

    const dialog = screen.getByRole('alertdialog')
    expect(within(dialog).getByText('Delete your CareBox preferences?')).toBeTruthy()
    fireEvent.click(within(dialog).getByRole('button', { name: 'Keep my preferences' }))
    expect(onDelete).not.toHaveBeenCalled()
    expect(screen.queryByRole('alertdialog')).toBeNull()

    fireEvent.click(screen.getByRole('button', { name: 'Delete my CareBox preferences' }))
    fireEvent.click(within(screen.getByRole('alertdialog')).getByRole('button', { name: 'Delete preferences' }))
    expect(onDelete).toHaveBeenCalledTimes(1)
  })
})

describe('Admin tables', () => {
  it('low stock is shown by text, not colour alone, on Products and Inventory', () => {
    for (const Table of [AdminCareBoxProducts, AdminCareBoxInventory]) {
      render(<Table products={EXAMPLE_PRODUCTS} />)
      const low = EXAMPLE_PRODUCTS.filter((p) => p.onHand < p.reorderLevel).length
      expect(low).toBeGreaterThan(0)
      expect(screen.getAllByText('Low', { exact: false }).filter((e) => e.textContent?.startsWith('Low'))).toHaveLength(low)
      cleanup()
    }
  })

  it('scrollable tables are focusable named regions', () => {
    render(<AdminCareBoxProducts products={EXAMPLE_PRODUCTS} />)
    const region = screen.getByRole('region', { name: 'CareBox products' })
    expect(region.tabIndex).toBe(0)
  })

  it('the selected order is marked semantically, not only by colour', () => {
    render(<AdminCareBoxOrderQueue orders={EXAMPLE_QUEUE} selected="CB-EXAMPLE2" />)
    const selected = screen.getByRole('button', { name: /CB-EXAMPLE2/ })
    expect(selected.getAttribute('aria-current')).toBe('true')
    expect(selected.textContent).toContain('(selected)')
    expect(screen.getByRole('button', { name: 'CB-EXAMPLE5' }).getAttribute('aria-current')).toBeNull()
  })
})

describe('CareBoxPrototypePage structure', () => {
  const SCREENS = [
    'landing', 'package', 'preferences', 'benefit', 'claim', 'tracking', 'history',
    'admin-overview', 'admin-products', 'admin-packages', 'admin-orders', 'admin-inventory', 'admin-analytics', 'admin-audit',
  ]

  it('labels everything as illustrative and shows the flag states', () => {
    renderPage('landing')
    expect(text()).toContain('Illustrative example — not real data')
    expect(text()).toContain('disabled')
  })

  it.each(SCREENS)('%s: renders no <main>, exactly one h1, and no skipped heading levels', (key) => {
    const { container } = renderPage(key)
    expect(container.querySelector('main')).toBeNull()
    const levels = [...container.querySelectorAll('h1, h2, h3, h4, h5, h6')].map((h) => Number(h.tagName[1]))
    expect(levels.filter((l) => l === 1)).toHaveLength(1)
    expect(levels[0]).toBe(1)
    for (let i = 1; i < levels.length; i++) expect(levels[i] - levels[i - 1]).toBeLessThanOrEqual(1)
  })
})
