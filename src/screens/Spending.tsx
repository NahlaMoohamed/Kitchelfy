import { useCallback } from 'react'
import { useSearchParams } from 'react-router'
import { today } from '../lib/expiry.ts'
import { addMonths, listPurchases, money, sumUp } from '../lib/spending.ts'
import { useList } from '../lib/useList.ts'
import { useSettings } from '../settings.tsx'

export function Spending() {
  const { t, locale } = useSettings()
  // Kept in the address, so a reload stays on the same month.
  const [params, setParams] = useSearchParams()
  const thisMonth = today().slice(0, 7)
  const asked = params.get('month') ?? ''
  const month = /^\d{4}-(0[1-9]|1[0-2])$/.test(asked) && asked < thisMonth ? asked : thisMonth
  const go = (count: number) => setParams({ month: addMonths(month, count) }, { replace: true })
  const name = new Date(`${month}-01T00:00:00Z`).toLocaleDateString(locale, {
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  })
  return (
    <>
      <h1>{t('nav.spending')}</h1>
      <div className="row">
        <button type="button" className="icon turn" aria-label={t('spending.earlier')} onClick={() => go(-1)}>
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="m15 5-7 7 7 7" />
          </svg>
        </button>
        <h2 aria-live="polite">{name}</h2>
        <button
          type="button"
          className="icon turn"
          aria-label={t('spending.later')}
          disabled={month === thisMonth}
          onClick={() => go(1)}
        >
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="m9 5 7 7-7 7" />
          </svg>
        </button>
      </div>
      {/* The key makes sure that one month's total never shows under another month's name. */}
      <Month key={month} month={month} />
    </>
  )
}

function Month({ month }: { month: string }) {
  const { t, locale } = useSettings()
  const { rows, error } = useList(useCallback(() => listPurchases(month), [month]))
  if (error)
    return (
      <p role="alert" className="error">
        {t(error)}
      </p>
    )
  if (!rows) return <p className="empty">{t('common.loading')}</p>
  const { total, stores, unpriced } = sumUp(rows)
  return (
    <>
      <section className="card">
        <p className="muted">{t('spending.total')}</p>
        <p className="total">{money(total, locale)}</p>
        {unpriced > 0 && <small>{t('spending.unpriced', { number: String(unpriced) })}</small>}
      </section>
      {stores.length > 0 ? (
        <>
          <h2>{t('spending.byStore')}</h2>
          <ul className="items">
            {stores.map((store) => (
              <li className="card row" key={store.name ?? ''}>
                <bdi className="name">{store.name ?? t('spending.noStore')}</bdi>
                <span className="sum">{money(store.total, locale)}</span>
              </li>
            ))}
          </ul>
        </>
      ) : (
        unpriced === 0 && <p className="empty">{t('spending.none')}</p>
      )}
    </>
  )
}
