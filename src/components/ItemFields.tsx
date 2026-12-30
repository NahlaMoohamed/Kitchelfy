import { useId, useState, type ComponentProps } from 'react'
import type { TextKey } from '../i18n/en.ts'
import { today } from '../lib/expiry.ts'
import { listLocations } from '../lib/locations.ts'
import { CATEGORIES, listProducts, listStores, UNITS, type Category, type ItemDetails } from '../lib/pantry.ts'
import { useList } from '../lib/useList.ts'
import { useSettings } from '../settings.tsx'
import { Field } from './Form.tsx'

function Select({ label, ...select }: ComponentProps<'select'> & { label: TextKey }) {
  const { t } = useSettings()
  const id = useId()
  return (
    <div className="field">
      <label htmlFor={id}>{t(label)}</label>
      <select id={id} {...select} />
    </div>
  )
}

/** The fields of a pantry item: empty for a new one, or filled in from "item". */
export function ItemFields({ item }: { item?: ItemDetails }) {
  const { t } = useSettings()
  const { rows: loaded } = useList(listLocations)
  // Until the list arrives, offer the item's own location, so saving can't lose it.
  const locations = loaded ?? (item?.location ? [item.location] : [])
  const purchase = item?.line?.purchase
  const { rows: products } = useList(listProducts)
  const { rows: stores } = useList(listStores)
  const [category, setCategory] = useState<Category>(item?.product.category ?? 'other')

  return (
    <>
      <Field
        label="item.name"
        name="name"
        list="products"
        maxLength={120}
        pattern=".*\S.*"
        autoComplete="off"
        defaultValue={item?.product.name}
        required
        onChange={(event) => {
          // Buying something again: use the category it had last time.
          const typed = event.target.value.trim().toLowerCase()
          const known = products?.find((product) => product.name.toLowerCase() === typed)
          if (known) setCategory(known.category)
        }}
      />
      <datalist id="products">
        {products?.map((product) => (
          <option key={product.name} value={product.name} />
        ))}
      </datalist>
      <Select
        label="item.category"
        name="category"
        value={category}
        onChange={(event) => setCategory(event.target.value as Category)}
      >
        {CATEGORIES.map((code) => (
          <option key={code} value={code}>
            {t(`category.${code}`)}
          </option>
        ))}
      </Select>
      <div className="pair">
        <Field
          label="item.quantity"
          name="quantity"
          inputMode="decimal"
          defaultValue={item?.quantity ?? 1}
          autoComplete="off"
          required
        />
        <Select label="item.unit" name="unit" defaultValue={item?.unit ?? 'piece'}>
          {UNITS.map((unit) => (
            <option key={unit} value={unit}>
              {t(`unit.${unit}`)}
            </option>
          ))}
        </Select>
      </div>
      {item && <small>{t('item.quantityHelp')}</small>}
      <div className="pair">
        <Field label="item.expiresOn" name="expires" type="date" defaultValue={item?.expiry_date ?? ''} />
        <Select label="item.location" name="location" defaultValue={item?.location?.id ?? ''}>
          <option value="">{t('pantry.noLocation')}</option>
          {locations.map((location) => (
            <option key={location.id} value={location.id}>
              {location.name}
            </option>
          ))}
        </Select>
      </div>
      <div className="pair">
        <Field
          label="item.price"
          name="price"
          inputMode="decimal"
          autoComplete="off"
          defaultValue={item?.line?.price_aed ?? ''}
        />
        <Field
          label="item.boughtOn"
          name="bought"
          type="date"
          defaultValue={item ? purchase?.purchased_on : today()}
          max={today()}
        />
      </div>
      <Field label="item.store" name="store" list="stores" maxLength={80} autoComplete="off" defaultValue={purchase?.store?.name} />
      <datalist id="stores">
        {stores?.map((store) => (
          <option key={store.name} value={store.name} />
        ))}
      </datalist>
    </>
  )
}
