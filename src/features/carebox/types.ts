import type { OrderEvent, OrderStatus } from './model/orderStatus'
import type { PackageSlug } from './model/preferences'

export type ProductCategory =
  | 'menstrual_care'
  | 'hygiene'
  | 'personal_care'
  | 'comfort_accessory'
  | 'food'
  | 'stationery'
  | 'merchandise'
  | 'brand_insert'

export const CATEGORY_LABEL: Readonly<Record<ProductCategory, string>> = {
  menstrual_care: 'Menstrual care',
  hygiene: 'Hygiene',
  personal_care: 'Personal care',
  comfort_accessory: 'Comfort',
  food: 'Treat',
  stationery: 'Stationery',
  merchandise: 'Merchandise',
  brand_insert: 'SIRILA insert',
}

export interface PackageItem {
  name: string
  category: ProductCategory
  /** e.g. "1 pack" — never an invented count when the real one is unknown. */
  quantityLabel: string
  description: string
  personalisable: boolean
}

/** Price is only ever present once it has been verified server-side (doc 05 §3.4). */
export type PackagePrice = { verified: false } | { verified: true; amount: number; currency: 'INR' }

export interface CareBoxPackage {
  slug: PackageSlug
  name: string
  tagline: string
  highlights: string[]
  containsMenstrualProducts: boolean
  /** Items are listed in addition to the package named here (e.g. "Everything in Mini"). */
  includesPackage?: PackageSlug
  items: PackageItem[]
  price: PackagePrice
}

export interface AddressSnapshot {
  recipientName: string
  /** Masked for display, e.g. "••••••1234". */
  phoneMasked: string
  lines: string[]
  city: string
  state: string
  pincode: string
}

export interface OrderItemSnapshot {
  name: string
  variantLabel?: string
  quantity: number
}

export interface CareBoxOrderView {
  orderRef: string
  createdAt: string
  packageSlug: PackageSlug
  packageName: string
  status: OrderStatus
  events: OrderEvent[]
  /** Only present once fulfilment has entered them. */
  courier?: string
  trackingRef?: string
  address: AddressSnapshot
  items: OrderItemSnapshot[]
}
