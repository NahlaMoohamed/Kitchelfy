import { db } from './supabase.ts'

export interface Location {
  id: string
  name: string
}

/** Row-level security limits this to the person's own household. */
export const listLocations = () =>
  db().from('locations').select('id, name').order('name').overrideTypes<Location[], { merge: false }>()
