import { useState } from 'react'
import { Link } from 'react-router'
import { Field, Form } from '../components/Form.tsx'
import { APP_NAME } from '../config/app.ts'
import type { TextKey } from '../i18n/en.ts'
import { errorText } from '../lib/errors.ts'
import { savedInvite } from '../lib/invite.ts'
import { db, linkFailed } from '../lib/supabase.ts'
import { useSession } from '../session.tsx'
import { useSettings } from '../settings.tsx'

const text = (values: FormData, name: string) => String(values.get(name)).trim()
const password = (values: FormData) => String(values.get('password'))

const emailField = (
  <Field label="auth.email" name="email" type="email" autoComplete="email" dir="ltr" required />
)
const newPasswordField = (label: TextKey) => (
  <Field
    label={label}
    hint="auth.passwordHint"
    name="password"
    type="password"
    autoComplete="new-password"
    minLength={8}
    dir="ltr"
    required
  />
)

export function Login() {
  const { t } = useSettings()
  return (
    <>
      <h1>{t('auth.login')}</h1>
      {savedInvite() && <p>{t('auth.invited')}</p>}
      {linkFailed && <p className="error">{t('auth.linkExpired')}</p>}
      <Form
        submit="auth.login"
        onSubmit={async (values) => {
          const { error } = await db().auth.signInWithPassword({
            email: text(values, 'email'),
            password: password(values),
          })
          return error && errorText(error)
        }}
      >
        {emailField}
        <Field
          label="auth.password"
          name="password"
          type="password"
          autoComplete="current-password"
          dir="ltr"
          required
        />
      </Form>
      {/* Most people who were invited have no account yet. */}
      <Link to="/signup" className={savedInvite() ? 'secondary' : undefined}>
        {t('auth.signup')}
      </Link>
      <Link to="/forgot">{t('auth.forgot')}</Link>
    </>
  )
}

export function SignUp() {
  const { t, language } = useSettings()
  const [sentTo, setSentTo] = useState<string | null>(null)
  const [again, setAgain] = useState<TextKey | null>(null)

  if (sentTo) {
    return (
      <>
        <h1>{t('auth.checkEmail')}</h1>
        <p dir="ltr" className="sent-to">
          {sentTo}
        </p>
        <p>{t('auth.confirmSent')}</p>
        <p className="empty">{t('auth.checkSpam')}</p>
        <button
          type="button"
          className="secondary"
          onClick={async () => {
            const { error } = await db().auth.resend({
              type: 'signup',
              email: sentTo,
              options: { emailRedirectTo: location.origin },
            })
            setAgain(error ? errorText(error) : 'auth.sentAgain')
          }}
        >
          {t('auth.sendAgain')}
        </button>
        <p role="status">{again && t(again)}</p>
        <Link to="/">{t('auth.backToLogin')}</Link>
      </>
    )
  }

  return (
    <>
      <h1>{t('auth.signup')}</h1>
      <Form
        submit="auth.signup"
        onSubmit={async (values) => {
          const email = text(values, 'email')
          const { data, error } = await db().auth.signUp({
            email,
            password: password(values),
            options: {
              emailRedirectTo: location.origin,
              data: { display_name: text(values, 'name'), language },
            },
          })
          if (error) return errorText(error)
          if (!data.session) setSentTo(email)
          return null
        }}
      >
        <Field label="auth.name" name="name" autoComplete="given-name" maxLength={80} required />
        {emailField}
        {newPasswordField('auth.password')}
      </Form>
      <Link to="/">{t('auth.backToLogin')}</Link>
    </>
  )
}

export function ForgotPassword() {
  const { t } = useSettings()
  const [sent, setSent] = useState(false)
  return (
    <>
      <h1>{t(sent ? 'auth.checkEmail' : 'auth.forgotTitle')}</h1>
      {sent ? (
        <>
          <p>{t('auth.resetSent')}</p>
          <p className="empty">{t('auth.checkSpam')}</p>
        </>
      ) : (
        <>
          <p>{t('auth.forgotHelp')}</p>
          <Form
            submit="auth.sendLink"
            onSubmit={async (values) => {
              const { error } = await db().auth.resetPasswordForEmail(text(values, 'email'), {
                redirectTo: location.origin,
              })
              if (error) return errorText(error)
              setSent(true)
              return null
            }}
          >
            {emailField}
          </Form>
        </>
      )}
      <Link to="/">{t('auth.backToLogin')}</Link>
    </>
  )
}

export function ChoosePassword() {
  const { t } = useSettings()
  const { isNew, saveProfile, passwordChosen } = useSession()
  return (
    <>
      <h1>{isNew ? t('auth.newTitle', { app: APP_NAME }) : t('auth.chooseTitle')}</h1>
      {isNew && <p>{t('auth.newHelp')}</p>}
      <Form
        submit="common.save"
        onSubmit={async (values) => {
          if (isNew) {
            const failed = await saveProfile({ display_name: text(values, 'name') })
            if (failed) return failed
          }
          const { error } = await db().auth.updateUser({
            password: password(values),
            data: { needs_password: false },
          })
          if (error) return errorText(error)
          passwordChosen()
          return null
        }}
      >
        {isNew && (
          <Field label="auth.name" name="name" autoComplete="given-name" maxLength={80} pattern=".*\S.*" required />
        )}
        {newPasswordField(isNew ? 'auth.password' : 'auth.newPassword')}
      </Form>
    </>
  )
}
