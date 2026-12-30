// Everything in the build is public. Stop the build if a secret key was
// entered by mistake, without printing the key.
export function assertPublicKey(key: string | undefined) {
  if (!key) return
  let role: unknown
  try {
    role = JSON.parse(atob(key.split('.')[1] ?? '')).role
  } catch {
    // Not an older, JWT-style key.
  }
  if (key.startsWith('sb_secret_') || role === 'service_role') {
    throw new Error(
      'VITE_SUPABASE_PUBLISHABLE_KEY holds a secret key. Replace it with the publishable key, ' +
        'then make a new secret key in Supabase, because this one may have been exposed.',
    )
  }
}
