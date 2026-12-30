import { useLocation, useNavigate } from 'react-router'
import { BackLink } from '../components/BackLink.tsx'
import { Form } from '../components/Form.tsx'
import { ItemFields } from '../components/ItemFields.tsx'
import { useHousehold } from '../household.tsx'
import { addItem } from '../lib/pantry.ts'
import { useSettings } from '../settings.tsx'

export function AddItem() {
  const { t } = useSettings()
  const household = useHousehold()
  const navigate = useNavigate()
  const { state } = useLocation()
  return (
    <>
      <BackLink to={(state as { back?: string } | null)?.back ?? '/pantry'} />
      <h1>{t('item.add')}</h1>
      <Form
        submit="item.save"
        onSubmit={async (values) => {
          const failed = await addItem(household.id, values)
          if (!failed) await navigate('/pantry')
          return failed
        }}
      >
        <ItemFields />
      </Form>
    </>
  )
}
