import { useRef, useState } from 'react'
import { BackLink } from '../components/BackLink.tsx'
import { ConfirmButton } from '../components/ConfirmButton.tsx'
import { Field, Form } from '../components/Form.tsx'
import { useHousehold } from '../household.tsx'
import { errorText } from '../lib/errors.ts'
import { listLocations } from '../lib/locations.ts'
import { db } from '../lib/supabase.ts'
import { useList } from '../lib/useList.ts'
import { useSettings } from '../settings.tsx'

const nameOf = (values: FormData) => String(values.get('name')).trim()

export function Locations() {
  const { t } = useSettings()
  const household = useHousehold()
  const { rows: locations, error, reload } = useList(listLocations)
  const [editing, setEditing] = useState<string | null>(null)
  const addBox = useRef<HTMLDivElement>(null)

  return (
    <>
      <BackLink to="/account" />
      <h1>{t('locations.title')}</h1>
      <p className="muted">{t('locations.help')}</p>
      {error && (
        <p role="alert" className="error">
          {t(error)}
        </p>
      )}
      {!locations && !error && <p className="empty">{t('common.loading')}</p>}
      {locations?.length === 0 && <p className="empty">{t('locations.empty')}</p>}

      {locations?.map((location) =>
        editing === location.id ? (
          <div className="card" key={location.id}>
            <Form
              submit="common.save"
              onSubmit={async (values) => {
                const { error: failed } = await db()
                  .from('locations')
                  .update({ name: nameOf(values) })
                  .eq('id', location.id)
                if (failed) return errorText(failed)
                await reload()
                setEditing(null)
                return null
              }}
            >
              <NameField defaultValue={location.name} autoFocus />
            </Form>
            <button type="button" className="plain" onClick={() => setEditing(null)}>
              {t('common.cancel')}
            </button>
          </div>
        ) : (
          <div className="card setting" key={location.id}>
            <bdi>{location.name}</bdi>
            <div className="row actions">
              <button type="button" className="plain" onClick={() => setEditing(location.id)}>
                {t('locations.edit')}
              </button>
              <ConfirmButton
                label="locations.delete"
                question={t('locations.deleteAsk', { name: location.name })}
                onConfirm={async () => {
                  const { error: failed } = await db().from('locations').delete().eq('id', location.id)
                  if (failed) return errorText(failed)
                  await reload()
                  return null
                }}
              />
            </div>
          </div>
        ),
      )}

      <div className="card" ref={addBox}>
        <Form
          submit="locations.add"
          onSubmit={async (values) => {
            const { error: failed } = await db()
              .from('locations')
              .insert({ household_id: household.id, name: nameOf(values) })
            if (failed) return errorText(failed)
            addBox.current?.querySelector('form')?.reset()
            await reload()
            return null
          }}
        >
          <NameField />
        </Form>
      </div>
    </>
  )
}

function NameField(props: { defaultValue?: string; autoFocus?: boolean }) {
  return (
    <Field
      label={props.defaultValue ? 'locations.name' : 'locations.new'}
      name="name"
      maxLength={60}
      pattern=".*\S.*"
      autoComplete="off"
      required
      {...props}
    />
  )
}
