import { useState } from 'react'
import { ConfirmButton } from '../components/ConfirmButton.tsx'
import { Field, Form } from '../components/Form.tsx'
import { LanguageSelect } from '../components/LanguageSelect.tsx'
import { useHouseholdState } from '../household.tsx'
import type { TextKey } from '../i18n/en.ts'
import { errorText } from '../lib/errors.ts'
import { today } from '../lib/expiry.ts'
import { removeAllPhotos } from '../lib/photos.ts'
import { db } from '../lib/supabase.ts'
import { useSession } from '../session.tsx'
import { useSettings, type Theme } from '../settings.tsx'
import { HouseholdSection } from './HouseholdSection.tsx'

export function Account() {
  const { theme, setTheme, t, formatDate } = useSettings()
  const { user, profile, saveProfile, birthday, saveBirthday } = useSession()
  const { household, refresh } = useHouseholdState()
  const [editing, setEditing] = useState(false)
  const [error, setError] = useState<TextKey | null>(null)

  const alone = household?.members.length === 1
  const mustHandOver =
    !alone && household?.members.some((member) => member.id === user?.id && member.isOwner)

  async function deleteAccount() {
    // The household and its photos go too when nobody else is in it.
    const kept = household && alone && (await removeAllPhotos(household.id))
    if (kept) return kept
    const { error: failed } = await db().rpc('delete_my_account')
    if (failed) return errorText(failed)
    await db().auth.signOut({ scope: 'local' })
    return null
  }

  return (
    <>
      <h1>{t('account.title')}</h1>
      {editing ? (
        <div className="card">
          <Form
            submit="common.save"
            onSubmit={async (values) => {
              const failed = await saveProfile({ display_name: String(values.get('name')).trim() })
              if (failed) return failed
              const newBirthday = String(values.get('birthday') ?? '') || null
              if (birthday !== undefined && newBirthday !== birthday) {
                const notSaved = await saveBirthday(newBirthday)
                if (notSaved) return notSaved
              }
              setEditing(false)
              return null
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
            {birthday !== undefined && (
              <Field
                label="account.birthday"
                hint="account.birthdayHint"
                name="birthday"
                type="date"
                autoComplete="bday"
                min="1900-01-01"
                max={today()}
                defaultValue={birthday ?? ''}
              />
            )}
          </Form>
          <button type="button" className="plain" onClick={() => setEditing(false)}>
            {t('common.cancel')}
          </button>
        </div>
      ) : (
        <div className="card">
          <p className="logged-in">{t('account.loggedIn')}</p>
          <dl className="details">
            <dt>{t('auth.name')}</dt>
            <dd>
              <bdi>{profile ? profile.display_name || t('account.noName') : t('common.loading')}</bdi>
            </dd>
            <dt>{t('auth.email')}</dt>
            <dd>
              <bdi>{user?.email}</bdi>
            </dd>
            {birthday !== undefined && (
              <>
                <dt>{t('account.birthday')}</dt>
                <dd>{birthday ? formatDate(new Date(`${birthday}T00:00`)) : t('account.notAdded')}</dd>
              </>
            )}
          </dl>
          {profile && (
            <button type="button" className="plain" onClick={() => setEditing(true)}>
              {t('account.edit')}
            </button>
          )}
        </div>
      )}

      {household && <HouseholdSection />}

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
      <ConfirmButton
        label="account.delete"
        question={t(
          !household
            ? 'account.deleteAloneAsk'
            : alone
              ? 'account.deleteLastAsk'
              : mustHandOver
                ? 'household.ownerMustHandOver'
                : 'account.deleteAsk',
        )}
        onOpen={refresh}
        onConfirm={mustHandOver ? undefined : deleteAccount}
      />
    </>
  )
}
