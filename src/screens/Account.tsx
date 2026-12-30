import { useState } from 'react'
import { Field, Form } from '../components/Form.tsx'
import { LanguageSelect } from '../components/LanguageSelect.tsx'
import type { TextKey } from '../i18n/en.ts'
import { errorText } from '../lib/errors.ts'
import { db } from '../lib/supabase.ts'
import { useSession } from '../session.tsx'
import { useSettings, type Theme } from '../settings.tsx'

export function Account() {
  const { theme, setTheme, t } = useSettings()
  const { user, profile, saveProfile } = useSession()
  const [editing, setEditing] = useState(false)
  const [error, setError] = useState<TextKey | null>(null)

  return (
    <>
      <h1>{t('account.title')}</h1>
      {editing ? (
        <div className="card">
          <Form
            submit="common.save"
            onSubmit={async (values) => {
              const failed = await saveProfile({ display_name: String(values.get('name')).trim() })
              if (!failed) setEditing(false)
              return failed
            }}
          >
            <Field
              label="auth.name"
              name="name"
              autoComplete="given-name"
              defaultValue={profile?.display_name}
              maxLength={80}
              required
              autoFocus
            />
          </Form>
          <button type="button" className="plain" onClick={() => setEditing(false)}>
            {t('common.cancel')}
          </button>
        </div>
      ) : (
        <div className="card setting">
          <div>
            <bdi>{profile ? profile.display_name || t('account.noName') : t('common.loading')}</bdi>
            <small>
              <bdi>{user?.email}</bdi>
            </small>
          </div>
          {profile && (
            <button type="button" className="plain" onClick={() => setEditing(true)}>
              {t('account.edit')}
            </button>
          )}
        </div>
      )}

      <h2>{t('settings.title')}</h2>
      <div className="card setting">
        <span aria-hidden="true">{t('settings.language')}</span>
        <LanguageSelect onChange={async (language) => setError(await saveProfile({ language }))} />
      </div>
      <label className="card setting">
        {t('settings.appearance')}
        <select
          value={theme}
          onChange={async (event) => {
            const choice = event.target.value as Theme
            setTheme(choice)
            setError(await saveProfile({ theme: choice }))
          }}
        >
          <option value="system">{t('theme.system')}</option>
          <option value="light">{t('theme.light')}</option>
          <option value="dark">{t('theme.dark')}</option>
        </select>
      </label>
      {error && (
        <p role="alert" className="error">
          {t(error)}
        </p>
      )}
      <button
        type="button"
        className="secondary"
        onClick={async () => {
          // "local" signs out this device only, not the person's other phones.
          const { error: failed } = await db().auth.signOut({ scope: 'local' })
          setError(failed && errorText(failed))
        }}
      >
        {t('account.signOut')}
      </button>
    </>
  )
}
