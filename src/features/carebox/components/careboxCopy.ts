/**
 * Shared CareBox copy where the exact wording matters for privacy accuracy
 * or for decisions still open (docs/product/carebox/01 §10, 04 §2, 07).
 * Keep member-facing and staff-facing statements consistent with doc 04 §2.2:
 * fulfilment, support and finance never see raw preference answers; only the
 * dedicated privacy role can open them, case by case, and every view is logged.
 */

/** Member-facing: who can see preference answers. */
export const MEMBER_PREFERENCE_ACCESS =
  'Our packing, support and finance teams never see your answers. Packers see only the items to put in your box. ' +
  'In rare cases, such as a support request you raise, a specially authorised privacy officer can view them, and every view is recorded.'

/** Member-facing: who can see the delivery address. */
export const MEMBER_ADDRESS_ACCESS =
  'We share your name, delivery address and phone number only with our delivery partner, only to deliver this box.'

/** Staff-facing: shown beside the packing slip. */
export const STAFF_PREFERENCE_NOTICE =
  'Raw preference answers aren’t shown to fulfilment, support or finance. You see only the items to pack. ' +
  'Only the privacy role can open them, and every view is logged.'

/** Free-text preference fields. */
export const NO_HEALTH_DETAILS_HINT = 'Please don’t include health or medical details. Just tell us what to leave out.'

/** The support channel is an open owner decision (doc 01 §10.2). */
export const SUPPORT_PENDING_NOTE =
  'Help with CareBox orders will be available here once the pilot’s support channel is confirmed.'

/** Delivery areas and courier are an open owner decision (doc 01 §10.2). */
export const DELIVERY_AREA_PENDING_NOTE =
  'Pilot delivery areas haven’t been decided yet. In the live service we’ll check your pincode here before you pay.'
