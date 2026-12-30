import { Link } from 'react-router'
import { ItemList } from '../components/ItemList.tsx'
import type { TextKey } from '../i18n/en.ts'
import { freshness } from '../lib/expiry.ts'
import { listItems } from '../lib/pantry.ts'
import { useList } from '../lib/useList.ts'
import { useSettings } from '../settings.tsx'

function greeting(hour: number): TextKey {
  if (hour >= 4 && hour < 12) return 'home.morning'
  return hour >= 12 && hour < 17 ? 'home.afternoon' : 'home.evening'
}

export function Home() {
  const { t } = useSettings()
  const { rows: items, error, reload } = useList(listItems)
  // Expired items stay here too, until someone marks them used or thrown away.
  const soon = items?.filter((item) => freshness(item.expiry_date) !== 'fine')

  return (
    <>
      <h1>{t(greeting(new Date().getHours()))}</h1>
      <Link to="/add" state={{ back: '/' }} className="primary">
        {t('item.add')}
      </Link>
      <h2>{t('home.useSoon')}</h2>
      {error && (
        <p role="alert" className="error">
          {t(error)}
        </p>
      )}
      {!items && !error && <p className="empty">{t('common.loading')}</p>}
      {soon?.length === 0 && <p className="empty">{t('home.nothingSoon')}</p>}
      {soon && <ItemList items={soon} reload={reload} />}
    </>
  )
}
