import { createContext, use, useCallback, useEffect, useState, type ReactNode } from 'react'
import type { TextKey } from './i18n/en.ts'
import { errorText } from './lib/errors.ts'
import { db } from './lib/supabase.ts'
import { useRefresh } from './lib/refresh.ts'

export interface Member {
  id: string
  name: string
  isOwner: boolean
}

export interface Household {
  id: string
  name: string
  members: Member[]
}

interface MemberRow {
  user_id: string
  role: 'owner' | 'member'
  households: { id: string; name: string }
  profiles: { display_name: string }
}

interface HouseholdState {
  /** undefined while loading, null when the person has no household. */
  household: Household | null | undefined
  error: TextKey | null
  refresh: () => Promise<void>
}

const HouseholdContext = createContext<HouseholdState | null>(null)

export function HouseholdProvider({ children }: { children: ReactNode }) {
  const [household, setHousehold] = useState<Household | null>()
  const [error, setError] = useState<TextKey | null>(null)

  const refresh = useCallback(async () => {
    // Row-level security limits this to the person's own household.
    const { data, error: failed } = await db()
      .from('household_members')
      .select('user_id, role, households(id, name), profiles(display_name)')
      .order('joined_at')
      .overrideTypes<MemberRow[], { merge: false }>()
    if (failed) {
      setError(errorText(failed))
      return
    }
    setError(null)
    const first = data[0]
    setHousehold(
      first
        ? {
            ...first.households,
            members: data.map((row) => ({
              id: row.user_id,
              name: row.profiles.display_name,
              isOwner: row.role === 'owner',
            })),
          }
        : null,
    )
  }, [])

  useEffect(() => void refresh(), [refresh])
  useRefresh(refresh)

  return <HouseholdContext value={{ household, error, refresh }}>{children}</HouseholdContext>
}

export function useHouseholdState(): HouseholdState {
  const state = use(HouseholdContext)
  if (!state) throw new Error('useHouseholdState needs HouseholdProvider')
  return state
}

/** For screens that are only shown to people in a household. */
export function useHousehold(): Household {
  const { household } = useHouseholdState()
  if (!household) throw new Error('This screen needs a household')
  return household
}
