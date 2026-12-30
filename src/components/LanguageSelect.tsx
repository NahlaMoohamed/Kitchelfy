import { useSettings, type Language } from '../settings.tsx'

export function LanguageSelect({ onChange }: { onChange?: (language: Language) => void }) {
  const { language, setLanguage, t } = useSettings()
  return (
    <select
      aria-label={t('settings.language')}
      value={language}
      onChange={(event) => {
        const choice = event.target.value as Language
        setLanguage(choice)
        onChange?.(choice)
      }}
    >
      <option value="en" lang="en">
        English
      </option>
      <option value="ar" lang="ar">
        العربية
      </option>
    </select>
  )
}
