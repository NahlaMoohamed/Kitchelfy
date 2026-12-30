import { Link, useLocation } from 'react-router'
import { freshness, relativeDay } from '../lib/expiry.ts'
import { unitText, type Item } from '../lib/pantry.ts'
import { useSettings } from '../settings.tsx'

export function ItemCard({ item, onClose }: { item: Item; onClose: (status: 'used' | 'wasted') => void }) {
  const { t, locale } = useSettings()
  const { pathname, search } = useLocation()
  const state = freshness(item.expiry_date)
  const when = item.expiry_date && relativeDay(item.expiry_date, locale)
  const { name } = item.product
  return (
    <li className={`card ${state}`}>
      <div className="row">
        <Link
          to={`/items/${item.id}`}
          state={{ back: pathname + search }}
          aria-label={t('item.editNamed', { name })}
          aria-describedby={`about-${item.id}`}
        >
          <bdi className="name">{name}</bdi>
          <div id={`about-${item.id}`}>
            <small>
              <bdi>{item.location?.name ?? t('pantry.noLocation')}</bdi> ·{' '}
              {item.quantity.toLocaleString(locale, { maximumFractionDigits: 3 })}{' '}
              {t(unitText(item.unit, item.quantity))}
            </small>
            {when && (
              <small className={`expiry ${state}`}>
                {state === 'expired' ? t('pantry.expired', { when }) : when}
              </small>
            )}
          </div>
        </Link>
        <div className="icons">
          <button
            type="button"
            className="icon"
            aria-label={t('item.used', { name })}
            onClick={() => onClose('used')}
          >
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="m5 13 4.5 4.5L19 7" />
            </svg>
          </button>
          <button
            type="button"
            className="icon"
            aria-label={t('item.wasted', { name })}
            onClick={() => onClose('wasted')}
          >
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13M10.5 11v5M13.5 11v5" />
            </svg>
          </button>
        </div>
      </div>
    </li>
  )
}
