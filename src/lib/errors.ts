import type { TextKey } from '../i18n/en.ts'

const known: Record<string, TextKey> = {
  invalid_credentials: 'error.credentials',
  email_not_confirmed: 'error.notConfirmed',
  user_already_exists: 'error.accountExists',
  email_exists: 'error.accountExists',
  weak_password: 'error.weakPassword',
  same_password: 'error.samePassword',
  email_address_invalid: 'error.badEmail',
  validation_failed: 'error.badEmail',
  over_email_send_rate_limit: 'error.tooMany',
  over_request_rate_limit: 'error.tooMany',
  otp_expired: 'error.linkExpired',
  23505: 'error.nameTaken', // the database's code for a duplicate
  // From our own database functions, which send these as the message.
  invalid_invite: 'error.invite',
  already_member: 'error.alreadyMember',
  already_in_household: 'household.alreadyIn',
  owner_only: 'error.ownerOnly',
  transfer_ownership_first: 'household.ownerMustHandOver',
  member_not_found: 'error.changed',
  not_a_member: 'error.changed',
  last_member: 'error.changed',
  item_not_found: 'error.changed',
  too_many_items: 'import.tooMany',
  recipe_not_found: 'error.changed',
  purchase_date_required: 'item.needsDate',
}

// Turns an error from Supabase into a text the person can act on.
export function errorText(error: { code?: string; name?: string; message?: string }): TextKey {
  const text = known[error.code ?? ''] ?? known[error.message ?? '']
  if (text) return text
  const message = error.message ?? ''
  // Supabase gives these two no code of their own.
  if (/^error sending .*email/i.test(message)) return 'error.emailSender'
  if (/api key|requested path is invalid/i.test(message)) return 'error.settings'
  const offline =
    error.name === 'AuthRetryableFetchError' || /failed to fetch|load failed|networkerror/i.test(message)
  if (!offline) console.error(error)
  return offline ? 'error.connection' : 'error.unknown'
}
