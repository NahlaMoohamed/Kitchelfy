import { useCallback, useState } from 'react'
import { useLocation, useNavigate, useParams } from 'react-router'
import { BackLink } from '../components/BackLink.tsx'
import { ConfirmButton } from '../components/ConfirmButton.tsx'
import { Form } from '../components/Form.tsx'
import { ItemFields } from '../components/ItemFields.tsx'
import { deleteItem, getItem, updateItem, type ItemDetails } from '../lib/pantry.ts'
import { useList } from '../lib/useList.ts'
import { useSettings } from '../settings.tsx'

export function EditItem() {
  const { t } = useSettings()
  const { id = '' } = useParams()
  const { state } = useLocation()
  const back = (state as { back?: string } | null)?.back ?? '/pantry'
  const { rows, error } = useList(useCallback(() => getItem(id), [id]))
  const item = rows?.[0]
  return (
    <>
      <BackLink to={back} />
      <h1>{t('item.edit')}</h1>
      {!rows && !error && <p className="empty">{t('common.loading')}</p>}
      {(error || (rows && !item)) && (
        <p role="alert" className="error">
          {t(error ?? 'error.changed')}
        </p>
      )}
      {item && <EditForm key={item.id} loaded={item} back={back} />}
    </>
  )
}

function EditForm({ loaded, back }: { loaded: ItemDetails; back: string }) {
  const { t } = useSettings()
  const navigate = useNavigate()
  // Keeps the first version, so that returning to the app doesn't change
  // fields the person is in the middle of editing.
  const [item] = useState(loaded)
  return (
    <>
      <Form
        submit="item.saveChanges"
        onSubmit={async (values) => {
          const failed = await updateItem(item.id, values)
          if (!failed) await navigate(back)
          return failed
        }}
      >
        <ItemFields item={item} />
      </Form>
      <ConfirmButton
        label="item.delete"
        question={t('item.deleteAsk', { name: item.product.name })}
        onConfirm={async () => {
          const failed = await deleteItem(item.id)
          if (!failed) await navigate(back)
          return failed
        }}
      />
    </>
  )
}
