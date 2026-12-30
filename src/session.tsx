import type { User } from '@supabase/supabase-js'
import { createContext, use, useEffect, useState, type ReactNode } from 'react'
import type { TextKey } from './i18n/en.ts'
import { errorText } from './lib/errors.ts'
import { cameFromResetLink, db } from './lib/supabase.ts'
import { useSettings, type Language, type Theme } from './settings.tsx'

interface Profile {
  display_name: string
  language: Language
  theme: Theme
}

interface Session {
  loading: boolean
  user: User | null
  profile: Profile | null
  /** Saves to the account. Returns the text to show when it fails. */
  saveProfile: (changes: Partial<Profile>) => Promise<TextKey | null>
  /** Like 1990-05-17. null when not given, undefined while not loaded. */
  birthday: string | null | undefined
  saveBirthday: (birthday: string | null) => Promise<TextKey | null>
  choosingPassword: boolean
  /** True until someone who was invited by email has chosen a name and password. */
  isNew: boolean
  passwordChosen: () => void
}

const SessionContext = createContext<Session | null>(null)

export function SessionProvider({ children }: { children: ReactNode }) {
  const { setLanguage, setTheme } = useSettings()
  const [loading, setLoading] = useState(true)
  const [user, setUser] = useState<User | null>(null)
  const [profile, setProfile] = useState<Profile | null>(null)
  const [birthday, setBirthday] = useState<string | null>()
  const [choosingPassword, setChoosingPassword] = useState(cameFromResetLink)

  useEffect(() => {
    // Only store the result here. Calling Supabase inside this callback can hang it.
    const { data } = db().auth.onAuthStateChange((event, session) => {
      setUser(session?.user ?? null)
      setLoading(false)
      if (event === 'SIGNED_OUT') {
        setProfile(null)
        setBirthday(undefined)
        setChoosingPassword(false)
      }
    })
    return () => data.subscription.unsubscribe()
  }, [])

  const isNew = user?.user_metadata.needs_password === true
  const userId = user?.id
  useEffect(() => {
    if (!userId) return
    let current = true
    void db()
      .from('profiles')
      .select('display_name, language, theme')
      .eq('id', userId)
      .maybeSingle<Profile>()
      .then(({ data }) => {
        // Without a connection the choices kept on this device stay in use.
        if (!current || !data) return
        setProfile(data)
        setLanguage(data.language)
        setTheme(data.theme)
      })
    void db()
      .from('birthdays')
      .select('birthday')
      .eq('user_id', userId)
      .maybeSingle<{ birthday: string }>()
      .then(({ data, error }) => {
        if (current && !error) setBirthday(data?.birthday ?? null)
      })
    return () => {
      current = false
    }
  }, [userId, setLanguage, setTheme])

  async function saveProfile(changes: Partial<Profile>) {
    if (!userId) return 'error.unknown'
    const { error } = await db().from('profiles').update(changes).eq('id', userId)
    if (error) return errorText(error)
    setProfile((old) => old && { ...old, ...changes })
    return null
  }

  async function saveBirthday(value: string | null) {
    if (!userId) return 'error.unknown'
    const table = db().from('birthdays')
    const { error } = await (value
      ? table.upsert({ user_id: userId, birthday: value })
      : table.delete().eq('user_id', userId))
    if (error) return errorText(error)
    setBirthday(value)
    return null
  }

  return (
    <SessionContext
      value={{
        loading,
        user,
        profile,
        saveProfile,
        birthday,
        saveBirthday,
        choosingPassword: choosingPassword || isNew,
        isNew,
        passwordChosen: () => setChoosingPassword(false),
      }}
    >
      {children}
    </SessionContext>
  )
}

export function useSession(): Session {
  const session = use(SessionContext)
  if (!session) throw new Error('useSession needs SessionProvider')
  return session
}
