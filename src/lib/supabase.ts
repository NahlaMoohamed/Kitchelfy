import { createClient } from '@supabase/supabase-js'

const url = import.meta.env.VITE_SUPABASE_URL
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY

// Email links come back with their result after the # in the address. Read it
// before the client does, because the client clears it.
const link = new URLSearchParams(location.hash.slice(1))
export const cameFromResetLink = link.get('type') === 'recovery' && link.has('access_token')
export const linkFailed = link.has('error_code')
if (linkFailed) history.replaceState(null, '', location.pathname)

// Null until the hosting project has both settings; App shows a message then.
// Only the start of the address counts: Supabase also shows it with /rest/v1/ added.
const client = url && key ? createClient(new URL(url.trim()).origin, key.trim()) : null
export const isConfigured = client !== null

export function db() {
  if (!client) throw new Error('Supabase is not configured')
  return client
}
