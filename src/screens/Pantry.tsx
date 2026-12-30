import { Link } from 'react-router'
import { ItemCard } from '../components/ItemCard.tsx'
import { listItems } from '../lib/pantry.ts'
import { useList } from '../lib/useList.ts'
import { useSettings } from '../settings.tsx'

export function Pantry() {
  const { t } = useSettings()
  const { rows: items, error } = useList(listItems)
  return (
    <>
      <h1>{t('pantry.title')}</h1>
      {error && (
        <p role="alert" className="error">
          {t(error)}
        </p>
      )}
      {!items && !error && <p className="empty">{t('common.loading')}</p>}
      {items?.length === 0 && <p className="empty">{t('pantry.empty')}</p>}
      <Link to="/add" className="primary">
        {t('item.add')}
      </Link>
      {items && items.length > 0 && (
        <ul className="items">
          {items.map((item) => (
            <ItemCard key={item.id} item={item} />
          ))}
        </ul>
      )}
    </>
  )
}
