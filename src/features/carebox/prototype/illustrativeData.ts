/**
 * ILLUSTRATIVE EXAMPLE DATA — NOT REAL. Used only by the CareBox Stage 2
 * prototype (/design-system/carebox, development builds). Contains no real
 * products, brands, suppliers, prices, people or addresses. Every price is
 * "not verified", so the UI shows its honest "pricing not yet confirmed"
 * state. Package contents follow docs/product/carebox/02 §4 (suggested,
 * not inventory commitments).
 */
import type { CareBoxOrderView, CareBoxPackage, ProductCategory } from '../types'
import type { OrderStatus } from '../model/orderStatus'
import type { CareBoxPreferences, PackageSlug } from '../model/preferences'

export const EXAMPLE_PACKAGES: CareBoxPackage[] = [
  {
    slug: 'mini',
    name: 'Mini CareBox',
    tagline: 'The essentials, thoughtfully.',
    highlights: ['Menstrual care you choose', 'A small wrapped treat', 'An affirmation card'],
    containsMenstrualProducts: true,
    items: [
      { name: 'Sanitary pads', category: 'menstrual_care', quantityLabel: '1 pack', description: 'Your choice of size and day, night or mixed pack.', personalisable: true },
      { name: 'Panty liners', category: 'menstrual_care', quantityLabel: '1 pack', description: 'Included if you choose them.', personalisable: true },
      { name: 'Individually wrapped chocolates', category: 'food', quantityLabel: 'A few pieces', description: 'A small treat. Leave it out any time.', personalisable: true },
      { name: 'Disposal bags', category: 'hygiene', quantityLabel: '1 pack', description: 'Discreet, sealable bags.', personalisable: false },
      { name: 'Pocket tissues', category: 'hygiene', quantityLabel: '1 pack', description: 'Soft tissues for your bag.', personalisable: false },
      { name: 'SIRILA affirmation card', category: 'brand_insert', quantityLabel: '1 card', description: 'A few kind words, printed on card.', personalisable: false },
    ],
    price: { verified: false },
  },
  {
    slug: 'comfort',
    name: 'Comfort CareBox',
    tagline: 'Essentials, plus a little comfort.',
    highlights: ['Everything in Mini', 'Hot water bag or heat pack', 'A SIRILA wellness journal'],
    containsMenstrualProducts: true,
    includesPackage: 'mini',
    items: [
      { name: 'Hot water bag or heat pack', category: 'comfort_accessory', quantityLabel: '1', description: 'For cosy evenings. Comes with the maker’s safety instructions.', personalisable: true },
      { name: 'Gentle personal care', category: 'personal_care', quantityLabel: '1–2 items', description: 'Fragrance-free options available.', personalisable: true },
      { name: 'Dry fruits or snack bars', category: 'food', quantityLabel: 'A small pack', description: 'Chosen around the exclusions you set.', personalisable: true },
      { name: 'Wellness journal', category: 'stationery', quantityLabel: '1', description: 'A calm place for your own notes.', personalisable: false },
      { name: 'Comfort accessory', category: 'comfort_accessory', quantityLabel: '1', description: 'Such as soft socks or an eye mask.', personalisable: false },
    ],
    price: { verified: false },
  },
  {
    slug: 'signature',
    name: 'Signature CareBox',
    tagline: 'Our most generous care.',
    highlights: ['Everything in Comfort', 'Premium care and self-care', 'A personal note card'],
    containsMenstrualProducts: true,
    includesPackage: 'comfort',
    items: [
      { name: 'Premium menstrual care', category: 'menstrual_care', quantityLabel: '1 pack', description: 'Matched to the product type you prefer.', personalisable: true },
      { name: 'Premium self-care', category: 'personal_care', quantityLabel: '1–2 items', description: 'Chosen around your exclusions.', personalisable: true },
      { name: 'Reusable comfort accessory', category: 'comfort_accessory', quantityLabel: '1', description: 'Made to last beyond this box.', personalisable: false },
      { name: 'Personal note card', category: 'brand_insert', quantityLabel: '1 card', description: 'Your own words, printed on a card in your own box.', personalisable: true },
      { name: 'SIRILA wellness keepsake', category: 'merchandise', quantityLabel: '1', description: 'A small SIRILA keepsake.', personalisable: false },
    ],
    price: { verified: false },
  },
  {
    slug: 'wellness',
    name: 'Wellness CareBox',
    tagline: 'Care, without menstrual products.',
    highlights: ['No menstrual products', 'Comfort and personal care', 'Journal, treat and card'],
    containsMenstrualProducts: false,
    items: [
      { name: 'Gentle personal care', category: 'personal_care', quantityLabel: '1–2 items', description: 'Fragrance-free options available.', personalisable: true },
      { name: 'Comfort accessory', category: 'comfort_accessory', quantityLabel: '1', description: 'Such as soft socks or an eye mask.', personalisable: false },
      { name: 'Wellness journal', category: 'stationery', quantityLabel: '1', description: 'A calm place for your own notes.', personalisable: false },
      { name: 'A small wrapped treat', category: 'food', quantityLabel: 'A few pieces', description: 'Leave it out any time.', personalisable: true },
      { name: 'SIRILA affirmation card', category: 'brand_insert', quantityLabel: '1 card', description: 'A few kind words, printed on card.', personalisable: false },
    ],
    price: { verified: false },
  },
]

const ADDRESS = {
  recipientName: 'Example Member',
  phoneMasked: '••••••0000',
  lines: ['Example House, Example Street'],
  city: 'Example City',
  state: 'Example State',
  pincode: '000000',
}

export const EXAMPLE_ORDERS: CareBoxOrderView[] = [
  {
    orderRef: 'CB-EXAMPLE2',
    createdAt: '2027-03-04T09:30:00Z',
    packageSlug: 'comfort',
    packageName: 'Comfort CareBox',
    status: 'dispatched',
    events: [
      { toStatus: 'order_created', occurredAt: '2027-03-04T09:30:00Z' },
      { toStatus: 'processing', occurredAt: '2027-03-05T06:10:00Z' },
      { toStatus: 'packed', occurredAt: '2027-03-05T11:45:00Z' },
      { toStatus: 'dispatched', occurredAt: '2027-03-06T08:00:00Z' },
    ],
    courier: 'Example Courier',
    trackingRef: 'EXAMPLE-TRACKING-REF',
    address: ADDRESS,
    items: [
      { name: 'Sanitary pads', variantLabel: 'Large · Night', quantity: 1 },
      { name: 'Disposal bags', quantity: 1 },
      { name: 'Pocket tissues', quantity: 1 },
      { name: 'Hot water bag', quantity: 1 },
      { name: 'Wellness journal', quantity: 1 },
      { name: 'SIRILA affirmation card', quantity: 1 },
    ],
  },
  {
    orderRef: 'CB-EXAMPLE1',
    createdAt: '2026-12-02T10:00:00Z',
    packageSlug: 'mini',
    packageName: 'Mini CareBox',
    status: 'delivered',
    events: [
      { toStatus: 'order_created', occurredAt: '2026-12-02T10:00:00Z' },
      { toStatus: 'processing', occurredAt: '2026-12-03T07:00:00Z' },
      { toStatus: 'dispatched', occurredAt: '2026-12-04T09:00:00Z' },
      { toStatus: 'delivered', occurredAt: '2026-12-07T13:20:00Z' },
    ],
    courier: 'Example Courier',
    trackingRef: 'EXAMPLE-TRACKING-REF',
    address: ADDRESS,
    items: [
      { name: 'Sanitary pads', variantLabel: 'Regular · Day', quantity: 1 },
      { name: 'Panty liners', quantity: 1 },
      { name: 'Disposal bags', quantity: 1 },
      { name: 'SIRILA affirmation card', quantity: 1 },
    ],
  },
]

/* ---- Admin prototype data ---------------------------------------------- */

export interface ExampleProductRow {
  sku: string
  name: string
  category: ProductCategory
  variants: string
  verified: boolean
  active: boolean
  onHand: number
  reorderLevel: number
  nextExpiry: string | null
}

export const EXAMPLE_PRODUCTS: ExampleProductRow[] = [
  { sku: 'EX-PAD-R-D', name: 'Sanitary pads', category: 'menstrual_care', variants: 'Regular · Day', verified: true, active: true, onHand: 42, reorderLevel: 20, nextExpiry: '2029-01-31' },
  { sku: 'EX-PAD-L-N', name: 'Sanitary pads', category: 'menstrual_care', variants: 'Large · Night', verified: true, active: true, onHand: 12, reorderLevel: 20, nextExpiry: '2028-11-30' },
  { sku: 'EX-LINER', name: 'Panty liners', category: 'menstrual_care', variants: '—', verified: true, active: true, onHand: 30, reorderLevel: 15, nextExpiry: '2029-03-31' },
  { sku: 'EX-CHOC-M', name: 'Wrapped chocolates', category: 'food', variants: 'Milk', verified: false, active: false, onHand: 0, reorderLevel: 25, nextExpiry: null },
  { sku: 'EX-HWB', name: 'Hot water bag', category: 'comfort_accessory', variants: '—', verified: true, active: true, onHand: 9, reorderLevel: 10, nextExpiry: null },
  { sku: 'EX-JRNL', name: 'Wellness journal', category: 'stationery', variants: '—', verified: true, active: true, onHand: 55, reorderLevel: 20, nextExpiry: null },
]

export interface ExampleQueueOrder {
  orderRef: string
  packageSlug: PackageSlug
  packageName: string
  status: OrderStatus
  createdAt: string
  pincodeRegion: string
}

export const EXAMPLE_QUEUE: ExampleQueueOrder[] = [
  { orderRef: 'CB-EXAMPLE5', packageSlug: 'mini', packageName: 'Mini CareBox', status: 'order_created', createdAt: '2027-03-07T08:12:00Z', pincodeRegion: 'Region A' },
  { orderRef: 'CB-EXAMPLE4', packageSlug: 'wellness', packageName: 'Wellness CareBox', status: 'processing', createdAt: '2027-03-06T16:40:00Z', pincodeRegion: 'Region B' },
  { orderRef: 'CB-EXAMPLE3', packageSlug: 'signature', packageName: 'Signature CareBox', status: 'failed', createdAt: '2027-03-02T11:05:00Z', pincodeRegion: 'Region A' },
  { orderRef: 'CB-EXAMPLE2', packageSlug: 'comfort', packageName: 'Comfort CareBox', status: 'dispatched', createdAt: '2027-03-04T09:30:00Z', pincodeRegion: 'Region C' },
]

export interface ExampleAuditRow {
  at: string
  actorRole: string
  action: string
  detail: string
}

export const EXAMPLE_AUDIT: ExampleAuditRow[] = [
  { at: '2027-03-06T08:00:00Z', actorRole: 'carebox_fulfilment', action: 'order.dispatched', detail: 'CB-EXAMPLE2 · tracking reference entered' },
  { at: '2027-03-05T14:22:00Z', actorRole: 'carebox_privacy', action: 'view_preferences', detail: 'Reason: support case EXAMPLE-101' },
  { at: '2027-03-05T10:02:00Z', actorRole: 'carebox_inventory', action: 'stock.adjustment', detail: 'EX-HWB −1 · reason: damaged in storage' },
  { at: '2027-03-04T09:00:00Z', actorRole: 'carebox_catalog', action: 'price.verify_pending', detail: 'Comfort CareBox · price not yet verified' },
]

/** Example raw answers, shown only to the privacy role after a recorded reason. */
export const EXAMPLE_PREFERENCES: CareBoxPreferences = {
  wantsMenstrualProducts: true,
  menstrualProductTypes: ['pads'],
  padSize: 'large',
  packType: 'night',
  chocolate: 'dark',
  foodExclusions: ['nuts'],
  foodExclusionsOther: '',
  personalCareExclusions: ['fragrance'],
  personalCareOther: '',
  preferredTier: 'comfort',
}
