// An invite link looks like /join#ABCDE-FGHIJ. The code comes after the # so
// that it is not sent to the hosting company. It is kept on this device until
// the person has signed up and joined.
const key = 'invite'

if (location.pathname === '/join' && location.hash.length > 1) {
  try {
    localStorage.setItem(key, decodeURIComponent(location.hash.slice(1)))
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
