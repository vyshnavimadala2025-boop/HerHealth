/** Proposed CareBox staff roles shown in the prototype (doc 04 §2.1). */
export type CareBoxStaffRole = 'carebox_fulfilment' | 'carebox_support' | 'carebox_finance'

export const STAFF_ROLE_LABEL: Record<CareBoxStaffRole, string> = {
  carebox_fulfilment: 'Fulfilment',
  carebox_support: 'Support',
  carebox_finance: 'Finance',
}
