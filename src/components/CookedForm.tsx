import { useState } from 'react'
import { Link } from 'react-router'
import type { TextKey } from '../i18n/en.ts'
import { readNumber } from '../lib/numbers.ts'
import { listItems, takeItems, unitText, type Item } from '../lib/pantry.ts'
import type { Recipe } from '../lib/recipes.ts'
import { planUse } from '../lib/suggest.ts'
import { useList } from '../lib/useList.ts'
import { useSettings } from '../settings.tsx'
import { Form } from './Form.tsx'
import { Amount } from './Ingredients.tsx'

/** Takes what the recipe used off the pantry, after the person has checked it. */
export function CookedForm({ recipe }: { recipe: Recipe }) {
  const { t } = useSettings()
  const { rows: items, error } = useList(listItems)
  if (error)
    return (
      <p role="alert" className="error">
        {t(error)}
      </p>
    )
  return items ? <Uses recipe={recipe} loaded={items} /> : <p className="empty">{t('common.loading')}</p>
}

type Taken = { item: Item; quantity: number }[]

function Uses({ recipe, loaded }: { recipe: Recipe; loaded: Item[] }) {
  const { t, locale, language } = useSettings()
  // Keeps the first version, so that a refresh doesn't change the list while someone edits it.
  const [{ uses, missing }] = useState(() => planUse(recipe.ingredients, loaded))
  const [taken, setTaken] = useState<Taken | null>(null)
  const [undone, setUndone] = useState(false)
  const amount = (quantity: number, { unit }: Item) =>
    `${quantity.toLocaleString(locale, { maximumFractionDigits: 3 })} ${t(unitText(unit, quantity))}`

  async function save(values: FormData): Promise<TextKey | null> {
    const list: Taken = []
    for (const { item } of uses) {
      const text = String(values.get(item.id)).trim()
      const quantity = text ? readNumber(text) : 0
      if (quantity === null) return 'cooked.badAmount'
      if (quantity >= 0.001) list.push({ item, quantity })
    }
    if (list.length === 0) return 'cooked.nothing'
    const failed = await takeItems(list.map(({ item, quantity }) => ({ id: item.id, quantity })))
    if (!failed) setTaken(list)
    return failed
  }

  if (undone) return <p role="status">{t('cooked.undone')}</p>

  if (taken)
    return (
      <>
        <section className="card" role="status">
          <h2>{t('cooked.done')}</h2>
          <ul className="ingredients">
            {taken.map(({ item, quantity }) => {
              const left = item.quantity - quantity
              return (
                <li key={item.id}>
                  <bdi>{item.product.name}</bdi>
                  <span className="muted">
                    {left >= 0.001 ? t('cooked.left', { amount: amount(left, item) }) : t('cooked.usedUp')}
                  </span>
                </li>
              )
            })}
          </ul>
        </section>
        <Form
          submit="item.undo"
          quiet
          onSubmit={async () => {
            const failed = await takeItems(taken.map(({ item, quantity }) => ({ id: item.id, quantity })), true)
            if (!failed) setUndone(true)
            return failed
          }}
        />
        <Link to="/pantry">{t('import.toPantry')}</Link>
      </>
    )

  return (
    <>
      {uses.length > 0 ? (
        <>
          <p>{t('cooked.help')}</p>
          <Form submit="cooked.save" onSubmit={save}>
            {uses.map(({ item, used, ingredient }) => (
              <label className="card row use" key={item.id}>
                <span>
                  <bdi className="name">{item.product.name}</bdi>
                  <small>{t('cooked.atHome', { amount: amount(item.quantity, item) })}</small>
                  {used === null && (
                    <small>
                      {t('cooked.recipeUses')} <Amount ingredient={ingredient} />
                    </small>
                  )}
                </span>
                <span className="used">
                  <input name={item.id} inputMode="decimal" autoComplete="off" defaultValue={used ?? ''} />
                  <span>{t(`unit.${item.unit}`)}</span>
                </span>
              </label>
            ))}
          </Form>
        </>
      ) : (
        <p className="empty">{t('cooked.none')}</p>
      )}
      {missing.length > 0 && (
        <p className="muted">{t('cooked.missing', { names: missing.join(language === 'ar' ? '، ' : ', ') })}</p>
      )}
    </>
  )
}
