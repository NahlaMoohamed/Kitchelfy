import type { TextKey } from '../i18n/en.ts'
import { errorText } from './errors.ts'
import { db } from './supabase.ts'

// An invite link looks like /join#ABCDE-FGHIJ. The code comes after the # so
// that it is not sent to the hosting company. It is kept on this device until
// the person has signed up and joined.
const key = 'invite'

// Links from invite emails also lead to /join, with login details after the #.
// Those must not be kept, so only something that looks like a code is.
const code = /^#([a-z0-9]{5}-[a-z0-9]{5})$/i.exec(location.hash)?.[1]
if (location.pathname === '/join' && code) {
  try {
    localStorage.setItem(key, code)
  } catch {
    // The person can still type the code.
  }
}

export function savedInvite(): string {
  try {
    return localStorage.getItem(key) ?? ''
  } catch {
    return ''
  }
}

export function forgetInvite() {
  try {
    localStorage.removeItem(key)
  } catch {
    // Nothing was saved.
  }
}

export const inviteLink = (code: string) => `${location.origin}/join#${code}`

/** An invite to this person's own email address. */
export interface MyInvite {
  id: string
  household_name: string
  invited_by: string
}

export async function listMyInvites() {
  const { data, error } = await db().rpc('my_invites')
  return { data: data as MyInvite[] | null, error }
}

/**
 * Emails a link that logs the person in, where the invite is waiting. Someone
 * without an account gets one, and chooses a name and password after opening it.
 */
export async function sendInviteEmail(email: string, language: string): Promise<TextKey | null> {
  const { error } = await db().auth.signInWithOtp({
    email,
    options: {
      emailRedirectTo: `${location.origin}/join`,
      // Only used when the account is new.
      data: { needs_password: true, language },
    },
  })
  return error && errorText(error)
}

/** Saves the invite and emails it. Without the email, the invite is taken back. */
export async function inviteByEmail(householdId: string, email: string, language: string): Promise<TextKey | null> {
  const { data: id, error } = await db().rpc('create_email_invite', { p_household_id: householdId, p_email: email })
  if (error) return errorText(error)
  const failed = await sendInviteEmail(email, language)
  if (failed) await db().from('invites').delete().eq('id', id as string)
  return failed
}
