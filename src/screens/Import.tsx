import { useState } from 'react'
import { Link } from 'react-router'
import { BackLink } from '../components/BackLink.tsx'
import { Form } from '../components/Form.tsx'
import { useHousehold } from '../household.tsx'
import type { TextKey } from '../i18n/en.ts'
import { importItems, readItems, type NewItem, type ReadFile } from '../lib/import.ts'
import { listLocations } from '../lib/locations.ts'
import { listItems, unitText } from '../lib/pantry.ts'
import { money } from '../lib/spending.ts'
import { useList } from '../lib/useList.ts'
import { useSettings } from '../settings.tsx'

/** Adds the items in an Excel or CSV file. The file itself never leaves the device. */
export function Import() {
  const { t, language } = useSettings()
  const [file, setFile] = useState<ReadFile | null>(null)
  const [error, setError] = useState<TextKey | null>(null)
  const [added, setAdded] = useState(0)

  async function read(chosen: File) {
    setError(null)
    setFile(null)
    try {
      // Loaded only here, because most visits don't need it.
      const { readSheet } = await import('../lib/sheet.ts')
      const result = readItems(readSheet(new Uint8Array(await chosen.arrayBuffer())))
      if (typeof result === 'string') setError(result)
      else setFile(result)
    } catch {
      setError('import.badFile')
    }
  }

  if (added > 0)
    return (
      <>
        <h1>{t('import.title')}</h1>
        <p role="status">{t('import.done', { number: String(added) })}</p>
        <Link to="/pantry" className="primary">
          {t('import.toPantry')}
        </Link>
      </>
    )

  return (
    <>
      <BackLink to="/pantry" />
      <h1>{t('import.title')}</h1>
      {!file && (
        <>
          <ol className="numbered">
            <li>{t('import.step1')}</li>
            <li>{t('import.step2')}</li>
            <li>{t('import.step3')}</li>
          </ol>
          <a className="secondary" href={`/pantry-${language}.xlsx`} download>
            {t('import.template')}
          </a>
        </>
      )}
      <label className={file ? 'secondary file' : 'primary file'}>
        {t(file ? 'import.another' : 'import.choose')}
        <input
          type="file"
          accept=".xlsx,.csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,text/csv"
          onChange={(event) => {
            const input = event.target
            const chosen = input.files?.[0]
            // Lets the same file be chosen again after it was corrected.
            if (chosen) void read(chosen).finally(() => (input.value = ''))
          }}
        />
      </label>
      {error && (
        <p role="alert" className="error">
          {t(error)}
        </p>
      )}
      {!file && <p className="muted">{t('import.ownFile')}</p>}
      {file && <Preview file={file} onAdded={setAdded} />}
    </>
  )
}

function Preview({ file, onAdded }: { file: ReadFile; onAdded: (count: number) => void }) {
  const { t, language } = useSettings()
  const household = useHousehold()
  const { rows: pantry, error: pantryError } = useList(listItems)
  const { rows: locations } = useList(listLocations)
  const [skip, setSkip] = useState(true)

  if (pantryError)
    return (
      <p role="alert" className="error">
        {t(pantryError)}
      </p>
    )
  if (!pantry || !locations) return <p className="empty">{t('common.loading')}</p>

  const same = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase()
  const atHome = file.items.filter((item) => pantry.some(({ product }) => same(product.name, item.name)))
  const items = skip ? file.items.filter((item) => !atHome.includes(item)) : file.items
  const places = new Map(items.flatMap(({ location }) => (location ? [[location.toLowerCase(), location]] : [])))
  const newPlaces = [...places.values()].filter((name) => !locations.some((one) => same(one.name, name)))
  const list = (names: string[]) => names.join(language === 'ar' ? '، ' : ', ')

  return (
    <>
      {file.problems.length > 0 && (
        <section className="card">
          <h2>{t('import.problems', { number: String(file.problems.length) })}</h2>
          <p className="muted">{t('import.problemsHelp')}</p>
          <ul className="problems">
            {file.problems.map(({ row, name, problem }) => (
              <li key={row}>
                <strong>
                  {t('import.row', { number: String(row) })}
                  {name && (
                    <>
                      {' · '}
                      <bdi>{name}</bdi>
                    </>
                  )}
                </strong>
                <small className="error">{t(problem)}</small>
              </li>
            ))}
          </ul>
        </section>
      )}
      {atHome.length > 0 && (
        <label className="check">
          <input type="checkbox" checked={skip} onChange={(event) => setSkip(event.target.checked)} />
          {t('import.skip', { number: String(atHome.length) })}
        </label>
      )}
      {newPlaces.length > 0 && <p>{t('import.newPlaces', { names: list(newPlaces) })}</p>}
      {file.unused.length > 0 && <p className="muted">{t('import.unused', { names: list(file.unused) })}</p>}
      {items.length > 0 ? (
        <>
          <h2>{t('import.ready', { number: String(items.length) })}</h2>
          <Form
            submit="import.add"
            onSubmit={async () => {
              const problem = await importItems(household.id, items)
              if (!problem) onAdded(items.length)
              return problem
            }}
          />
          <ul className="items">
            {items.map((item, index) => (
              <li className="card" key={index}>
                <bdi className="name">{item.name}</bdi>
                <small>
                  <Details item={item} />
                </small>
              </li>
            ))}
          </ul>
        </>
      ) : (
        <p className="empty">{t('import.nothing')}</p>
      )}
    </>
  )
}

/** "2 kg · Cupboard · Expires on 5 Jan 2027 · AED 12.00" */
function Details({ item }: { item: NewItem }) {
  const { t, locale, formatDate } = useSettings()
  const day = (date: string) => formatDate(new Date(`${date}T00:00:00`))
  return [
    `${item.quantity.toLocaleString(locale, { maximumFractionDigits: 3 })} ${t(unitText(item.unit, item.quantity))}`,
    item.location,
    item.category && t(`category.${item.category}`),
    item.expiry_date && `${t('item.expiresOn')} ${day(item.expiry_date)}`,
    item.price_aed !== null && money(item.price_aed, locale),
    item.store,
    item.purchased_on && `${t('item.boughtOn')} ${day(item.purchased_on)}`,
  ]
    .filter(Boolean)
    .join(' · ')
}
