import { useNavigate } from 'react-router'
import { Field, Form } from '../components/Form.tsx'
import { useHouseholdState } from '../household.tsx'
import { errorText } from '../lib/errors.ts'
import { forgetInvite, savedInvite } from '../lib/invite.ts'
import { db } from '../lib/supabase.ts'
import { useSession } from '../session.tsx'
import { useSettings } from '../settings.tsx'

/** Shown after login to people who have no household yet. */
export function Welcome() {
  const { t } = useSettings()
  const { refresh } = useHouseholdState()
  const { user } = useSession()
  const navigate = useNavigate()
  const code = savedInvite()

  async function enter() {
    forgetInvite()
    await navigate('/', { replace: true })
    await refresh()
  }

  const join = (
    <section className="card" key="join">
      <h2>{t('household.joinTitle')}</h2>
      <p className="empty">{t('household.joinHelp')}</p>
      <Form
        submit="household.join"
        onSubmit={async (values) => {
          const { error } = await db().rpc('redeem_invite', { p_code: values.get('code') })
          if (error) return errorText(error)
          await enter()
          return null
        }}
      >
        <Field
          label="household.code"
          name="code"
          defaultValue={code}
          autoComplete="off"
          autoCapitalize="characters"
          spellCheck={false}
          dir="ltr"
          required
        />
      </Form>
    </section>
  )

  const create = (
    <section className="card" key="create">
      <h2>{t('household.createTitle')}</h2>
      <p className="empty">{t('household.createHelp')}</p>
      <Form
        submit="household.create"
        onSubmit={async (values) => {
          const { error } = await db().rpc('create_household', {
            p_name: values.get('name'),
            p_locations: [
              t('household.locations.fridge'),
              t('household.locations.freezer'),
              t('household.locations.cupboard'),
            ],
          })
          if (error) return errorText(error)
          await enter()
          return null
        }}
      >
        <Field label="household.name" name="name" maxLength={80} pattern=".*\S.*" required />
      </Form>
    </section>
  )

  // Someone who followed an invite link sees joining first.
  return (
    <>
      <p className="logged-in">{t('account.loggedInAs', { email: user?.email ?? '' })}</p>
      {code ? [join, create] : [create, join]}
    </>
  )
}

/** Shown when someone in a household opens an invite link. */
export function AlreadyIn() {
  const { t } = useSettings()
  return <p>{t('household.alreadyIn')}</p>
}
