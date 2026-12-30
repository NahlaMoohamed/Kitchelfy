import { freshness, relativeDay } from '../lib/expiry.ts'
import { unitText, type Item } from '../lib/pantry.ts'
import { useSettings } from '../settings.tsx'

export function ItemCard({ item }: { item: Item }) {
  const { t, locale } = useSettings()
  const state = freshness(item.expiry_date)
  const when = item.expiry_date && relativeDay(item.expiry_date, locale)
  return (
    <li className={`card ${state}`}>
      <div className="row">
        <div>
          <bdi className="name">{item.product.name}</bdi>
          <small>
            <bdi>{item.location?.name ?? t('pantry.noLocation')}</bdi> ·{' '}
            {item.quantity.toLocaleString(locale, { maximumFractionDigits: 3 })} {t(unitText(item.unit, item.quantity))}
          </small>
        </div>
        {when && (
          <span className={`expiry ${state}`}>
            {state === 'expired' ? t('pantry.expired', { when }) : when}
          </span>
        )}
      </div>
    </li>
  )
}
