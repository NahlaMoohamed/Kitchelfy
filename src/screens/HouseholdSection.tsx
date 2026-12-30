import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router'
import { ConfirmButton } from '../components/ConfirmButton.tsx'
import { Field, Form } from '../components/Form.tsx'
import { APP_NAME } from '../config/app.ts'
import { useHousehold, useHouseholdState } from '../household.tsx'
import type { TextKey } from '../i18n/en.ts'
import { errorText } from '../lib/errors.ts'
import { inviteByEmail, inviteLink, sendInviteEmail } from '../lib/invite.ts'
import { removeAllPhotos } from '../lib/photos.ts'
import { useRefresh } from '../lib/refresh.ts'
import { db } from '../lib/supabase.ts'
import { useSession } from '../session.tsx'
import { useSettings } from '../settings.tsx'

export function HouseholdSection() {
  const { t } = useSettings()
  const { user } = useSession()
  const { refresh } = useHouseholdState()
  const household = useHousehold()
  const [renaming, setRenaming] = useState(false)

  const iAmOwner = household.members.some((member) => member.id === user?.id && member.isOwner)
  const alone = household.members.length === 1

  // Calls a database function, then shows the household as it now is.
  async function run(name: string, values: object): Promise<TextKey | null> {
    const { error } = await db().rpc(name, values)
    if (error) return errorText(error)
    await refresh()
    return null
  }

  return (
    <>
      <h2>{t('household.title')}</h2>
      {renaming ? (
        <div className="card">
          <Form
            submit="common.save"
            onSubmit={async (values) => {
              const { error } = await db()
                .from('households')
                .update({ name: String(values.get('name')).trim() })
                .eq('id', household.id)
              if (error) return errorText(error)
              await refresh()
              setRenaming(false)
              return null
            }}
          >
            <Field
              label="household.name"
              name="name"
              defaultValue={household.name}
              maxLength={80}
              pattern=".*\S.*"
              required
              autoFocus
            />
          </Form>
          <button type="button" className="plain" onClick={() => setRenaming(false)}>
            {t('common.cancel')}
          </button>
        </div>
      ) : (
        <div className="card setting">
          <bdi>{household.name}</bdi>
          {iAmOwner && (
            <button type="button" className="plain" onClick={() => setRenaming(true)}>
              {t('household.rename')}
            </button>
          )}
        </div>
      )}

      <Link to="/locations" className="card row">
        {t('locations.title')}
        <span className="chevron" aria-hidden="true" />
      </Link>

      {household.members.map((member) => {
        const name = member.name || t('household.someone')
        const isMe = member.id === user?.id
        return (
          <div className="card" key={member.id}>
            <div className="row">
              <bdi>{isMe ? t('household.you') : name}</bdi>
              <span className="muted">{t(member.isOwner ? 'household.owner' : 'household.member')}</span>
            </div>
            {iAmOwner && !isMe && (
              <div className="row actions">
                <ConfirmButton
                  label="household.makeOwner"
                  question={t('household.makeOwnerAsk', { name })}
                  onConfirm={() =>
                    run('transfer_ownership', { p_household_id: household.id, p_new_owner: member.id })
                  }
                />
                <ConfirmButton
                  label="household.remove"
                  question={t('household.removeAsk', { name })}
                  onConfirm={() =>
                    run('remove_member', { p_household_id: household.id, p_user_id: member.id })
                  }
                />
              </div>
            )}
          </div>
        )
      })}

      {iAmOwner && <Invites householdId={household.id} />}

      <ConfirmButton
        label="household.leave"
        question={t(
          alone
            ? 'household.leaveLastAsk'
            : iAmOwner
              ? 'household.ownerMustHandOver'
              : 'household.leaveAsk',
        )}
        onOpen={refresh}
        onConfirm={
          iAmOwner && !alone
            ? undefined
            : async () =>
                (alone && (await removeAllPhotos(household.id))) ||
                run('leave_household', { p_household_id: household.id, p_delete_if_last: alone })
        }
      />
    </>
  )
}

interface Invite {
  id: string
  label: string | null
  email: string | null
  expires_at: string
}

function Invites({ householdId }: { householdId: string }) {
  const { t, formatDate, language } = useSettings()
  const [invites, setInvites] = useState<Invite[]>([])
  const [step, setStep] = useState<'closed' | 'email' | 'code' | { sentTo: string } | { code: string }>('closed')
  const [copied, setCopied] = useState(false)

  const load = useCallback(async () => {
    const { data } = await db()
      .from('invites')
      .select('id, label, email, expires_at')
      .is('used_at', null)
      .gt('expires_at', new Date().toISOString())
      .order('created_at')
      .overrideTypes<Invite[], { merge: false }>()
    if (data) setInvites(data)
  }, [])
  useEffect(() => void load(), [load])
  useRefresh(load)

  const shareText = (code: string) =>
    t('household.shareText', { app: APP_NAME, code, link: inviteLink(code) }).replace(/[\u2068\u2069]/g, '')

  return (
    <>
      {invites.map((invite) => {
        const name = invite.email ?? invite.label ?? t('household.someone')
        return (
          <div className="card" key={invite.id}>
            <div className="row">
              <div>
                <bdi>{name}</bdi>
                <small>{t('household.pending')}</small>
                <small>{t('household.expires', { date: formatDate(new Date(invite.expires_at)) })}</small>
              </div>
              <ConfirmButton
                label="household.cancelInvite"
                question={t('household.cancelInviteAsk', { name })}
                onConfirm={async () => {
                  const { error } = await db().from('invites').delete().eq('id', invite.id)
                  if (error) return errorText(error)
                  await load()
                  return null
                }}
              />
            </div>
            {invite.email && <SendAgain email={invite.email} />}
          </div>
        )
      })}

      {step === 'closed' && (
        <button type="button" className="primary" onClick={() => setStep('email')}>
          {t('household.invite')}
        </button>
      )}

      {step === 'email' && (
        <div className="card">
          <Form
            submit="household.sendInvite"
            onSubmit={async (values) => {
              const email = String(values.get('email')).trim()
              const failed = await inviteByEmail(householdId, email, language)
              if (failed) return failed
              setStep({ sentTo: email })
              await load()
              return null
            }}
          >
            <Field label="household.theirEmail" name="email" type="email" autoComplete="off" dir="ltr" required autoFocus />
          </Form>
          <button type="button" className="plain" onClick={() => setStep('code')}>
            {t('household.codeInstead')}
          </button>
          <button type="button" className="plain" onClick={() => setStep('closed')}>
            {t('common.cancel')}
          </button>
        </div>
      )}

      {typeof step === 'object' && 'sentTo' in step && (
        <div className="card stack" role="status">
          <h3>{t('household.sentTitle')}</h3>
          <p dir="ltr" className="sent-to">
            {step.sentTo}
          </p>
          <p>{t('household.sentHelp')}</p>
          <p className="muted">{t('household.sentSpam')}</p>
          <button type="button" className="plain" onClick={() => setStep('closed')}>
            {t('household.done')}
          </button>
        </div>
      )}

      {step === 'code' && (
        <div className="card">
          <Form
            submit="household.makeCode"
            onSubmit={async (values) => {
              const { data, error } = await db().rpc('create_invite', {
                p_household_id: householdId,
                p_label: values.get('label'),
              })
              if (error) return errorText(error)
              setCopied(false)
              setStep({ code: data as string })
              await load()
              return null
            }}
          >
            <Field label="household.inviteFor" name="label" maxLength={80} autoComplete="off" autoFocus />
          </Form>
          <button type="button" className="plain" onClick={() => setStep('closed')}>
            {t('common.cancel')}
          </button>
        </div>
      )}

      {typeof step === 'object' && 'code' in step && (
        <div className="card stack">
          <h3>{t('household.sendTitle')}</h3>
          <p className="code" dir="ltr">
            {step.code}
          </p>
          <p>{t('household.sendHelp')}</p>
          <ol className="numbered">
            <li>{t('household.next.open')}</li>
            <li>{t('household.next.account')}</li>
            <li>{t('household.next.join')}</li>
          </ol>
          <p className="muted">{t('household.codeOnce')}</p>
          {'share' in navigator && (
            <button
              type="button"
              className="primary"
              // Closing the share sheet counts as an error; there is nothing to do.
              onClick={() => navigator.share({ text: shareText(step.code) }).catch(() => {})}
            >
              {t('household.share')}
            </button>
          )}
          <button
            type="button"
            className="secondary"
            onClick={async () => {
              await navigator.clipboard.writeText(shareText(step.code))
              setCopied(true)
            }}
          >
            {t(copied ? 'household.copied' : 'household.copy')}
          </button>
          <button type="button" className="plain" onClick={() => setStep('closed')}>
            {t('household.done')}
          </button>
        </div>
      )}
    </>
  )
}

function SendAgain({ email }: { email: string }) {
  const { t, language } = useSettings()
  const [result, setResult] = useState<TextKey | null>(null)
  return (
    <div className="row actions">
      <button
        type="button"
        className="plain"
        onClick={async () => setResult((await sendInviteEmail(email, language)) ?? 'auth.sentAgain')}
      >
        {t('household.sendAgain')}
      </button>
      <span role="status" className="muted">
        {result && t(result)}
      </span>
    </div>
  )
}
