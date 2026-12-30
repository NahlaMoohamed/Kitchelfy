import { useState } from 'react'
import type { TextKey } from '../i18n/en.ts'
import { setStatus, type Item } from '../lib/pantry.ts'
import { useSettings } from '../settings.tsx'
import { ItemCard } from './ItemCard.tsx'

interface Props {
  items: Item[]
  reload: () => Promise<void>
}

/** Pantry items with one-tap "used up" and "thrown away", and Undo for the last one. */
export function ItemList({ items, reload }: Props) {
  const { t } = useSettings()
  const [closed, setClosed] = useState<{ item: Item; status: 'used' | 'wasted' } | null>(null)
  const [error, setError] = useState<TextKey | null>(null)

  async function change(item: Item, status: 'active' | 'used' | 'wasted') {
    const failed = await setStatus(item.id, status)
    setError(failed)
    if (failed) return
    setClosed(status === 'active' ? null : { item, status })
    await reload()
  }

  return (
    <>
      {error && (
        <p role="alert" className="error">
          {t(error)}
        </p>
      )}
      {items.length > 0 && (
        <ul className="items">
          {items.map((item) => (
            <ItemCard key={item.id} item={item} onClose={(status) => void change(item, status)} />
          ))}
        </ul>
      )}
      <div role="status" className={closed ? 'undo' : undefined}>
        {closed && (
          <>
            <span>{t(`item.${closed.status}Done`, { name: closed.item.product.name })}</span>
            <button type="button" onClick={() => void change(closed.item, 'active')}>
              {t('item.undo')}
            </button>
          </>
        )}
      </div>
    </>
  )
}
