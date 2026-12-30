import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { ItemList } from '../components/ItemList.tsx'
import { listLocations } from '../lib/locations.ts'
import { listItems } from '../lib/pantry.ts'
import { searchable } from '../lib/search.ts'
import { useList } from '../lib/useList.ts'
import { useSettings } from '../settings.tsx'

export function Pantry() {
  const { t } = useSettings()
  const { rows: items, error, reload } = useList(listItems)
  const { rows: locations } = useList(listLocations)
  // Also kept in the address, so they are still there after editing an item.
  const [params, setParams] = useSearchParams()
  const [search, setSearch] = useState(params.get('search') ?? '')
  const [place, setPlace] = useState(params.get('location') ?? '')
  useEffect(() => {
    setParams({ ...(search && { search }), ...(place && { location: place }) }, { replace: true })
    // setParams changes on every navigation, and must not cause another one.
    // oxlint-disable-next-line react-hooks/exhaustive-deps
  }, [search, place])

  const shown = items?.filter(
    (item) =>
      searchable(item.product.name).includes(searchable(search)) &&
      (!place || (item.location?.id ?? 'none') === place),
  )
  const filters = [
    { id: '', name: t('pantry.all') },
    ...(locations ?? []),
    ...(items?.some((item) => !item.location) ? [{ id: 'none', name: t('pantry.noLocation') }] : []),
  ]

  return (
    <>
      <h1>{t('pantry.title')}</h1>
      <Link to="/add" className="primary">
        {t('item.add')}
      </Link>
      {/* Stands out while the pantry is empty, when it helps most. */}
      <Link to="/import" className={items?.length === 0 ? 'secondary' : undefined}>
        {t('import.link')}
      </Link>
      {items && items.length > 0 && (
        <>
          <input
            type="search"
            className="search"
            aria-label={t('pantry.search')}
            placeholder={t('pantry.search')}
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />
          <div className="chips" role="group" aria-label={t('pantry.filter')}>
            {filters.map((filter) => (
              <button
                key={filter.id}
                type="button"
                aria-pressed={place === filter.id}
                onClick={() => setPlace(filter.id)}
              >
                {filter.name}
              </button>
            ))}
          </div>
        </>
      )}
      {error && (
        <p role="alert" className="error">
          {t(error)}
        </p>
      )}
      {!items && !error && <p className="empty">{t('common.loading')}</p>}
      {shown?.length === 0 && <p className="empty">{t(items?.length ? 'pantry.noMatch' : 'pantry.empty')}</p>}
      {shown && <ItemList items={shown} reload={reload} />}
    </>
  )
}
