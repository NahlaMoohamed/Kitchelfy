import { createContext, use, useEffect, useLayoutEffect, useState, type ReactNode } from 'react'
import { ar } from './i18n/ar.ts'
import { en, type TextKey } from './i18n/en.ts'

export type Language = 'en' | 'ar'
export type Theme = 'system' | 'light' | 'dark'

const texts = { en, ar }
const pageColor = { light: '#F5F3EF', dark: '#1C1B19' }
const darkQuery = '(prefers-color-scheme: dark)'

// Storage can be blocked, for example in some private windows. The app still
// works then; it just forgets the choice.
function load(key: string): string | null {
  try {
    return localStorage.getItem(key)
  } catch {
    return null
  }
}

function save(key: string, value: string) {
  try {
    localStorage.setItem(key, value)
  } catch {
    // Nothing to do: see above.
  }
}

function firstLanguage(): Language {
  const saved = load('language')
  if (saved === 'en' || saved === 'ar') return saved
  return navigator.language.toLowerCase().startsWith('ar') ? 'ar' : 'en'
}

function firstTheme(): Theme {
  const saved = load('theme')
  return saved === 'light' || saved === 'dark' ? saved : 'system'
}

interface Settings {
  language: Language
  setLanguage: (language: Language) => void
  theme: Theme
  setTheme: (theme: Theme) => void
  /** Values fill the {placeholders} in the text. */
  t: (key: TextKey, values?: Record<string, string>) => string
  formatDate: (date: Date) => string
  /** For number and date formatting. Keeps the digits 0 to 9 in Arabic. */
  locale: string
}

const SettingsContext = createContext<Settings | null>(null)

export function SettingsProvider({ children }: { children: ReactNode }) {
  const [language, setLanguage] = useState(firstLanguage)
  const [theme, setTheme] = useState(firstTheme)
  const [deviceIsDark, setDeviceIsDark] = useState(() => matchMedia(darkQuery).matches)

  useEffect(() => {
    const query = matchMedia(darkQuery)
    const update = () => setDeviceIsDark(query.matches)
    query.addEventListener('change', update)
    return () => query.removeEventListener('change', update)
  }, [])

  // Layout effects run before the first paint, so the page never flashes the
  // wrong colors or direction.
  useLayoutEffect(() => {
    document.documentElement.lang = language
    document.documentElement.dir = language === 'ar' ? 'rtl' : 'ltr'
    save('language', language)
  }, [language])

  const shown = theme === 'system' ? (deviceIsDark ? 'dark' : 'light') : theme
  useLayoutEffect(() => {
    document.documentElement.dataset.theme = shown
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', pageColor[shown])
    save('theme', theme)
  }, [theme, shown])

  // The invisible marks around each value keep an English name readable inside
  // Arabic text, and the other way round.
  const t = (key: TextKey, values: Record<string, string> = {}) =>
    texts[language][key].replace(/\{(\w+)\}/g, (_, name: string) => `\u2068${values[name] ?? ''}\u2069`)
  // Arabic words with the digits 0 to 9, as is common in the UAE.
  const locale = language === 'ar' ? 'ar-AE-u-nu-latn' : 'en-GB'
  const formatDate = (date: Date) =>
    date.toLocaleDateString(locale, { day: 'numeric', month: 'short', year: 'numeric' })
  return <SettingsContext value={{ language, setLanguage, theme, setTheme, t, formatDate, locale }}>{children}</SettingsContext>
}

export function useSettings(): Settings {
  const settings = use(SettingsContext)
  if (!settings) throw new Error('useSettings needs SettingsProvider')
  return settings
}
