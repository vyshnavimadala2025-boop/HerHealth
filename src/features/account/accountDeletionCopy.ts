export const DELETE_ACCOUNT_CONFIRMATION_PHRASE = 'DELETE MY ACCOUNT'

export function isDeleteAccountConfirmed(phrase: string, acknowledged: boolean): boolean {
  return acknowledged && phrase === DELETE_ACCOUNT_CONFIRMATION_PHRASE
}

export const ACCOUNT_DELETION_MESSAGES = {
  admin_role_present:
    'This account has administrator access, so it can’t be deleted here. Another administrator must remove your administrator role first. Nothing was deleted.',
  unauthorized:
    'Your session has expired, so we couldn’t verify this request. Please log in again and retry.',
  data_not_deleted: 'We couldn’t delete your account. Your account was not deleted. Please try again.',
  account_not_closed:
    'Your SIRILA data has been deleted, but we couldn’t finish closing your login. Please try again to complete account deletion.',
  unknown:
    'We couldn’t confirm whether your account was deleted. Please try again. If it was already deleted, you’ll be signed out.',
} as const
