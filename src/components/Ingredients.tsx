import type { TextKey } from '../i18n/en.ts'
import { unitText, type Item } from '../lib/pantry.ts'
import type { Recipe } from '../lib/recipes.ts'
import { ML_PER_CUP, stockOf } from '../lib/suggest.ts'
import { useSettings } from '../settings.tsx'

type Ingredient = Recipe['ingredients'][number]

/** The list of ingredients. With "items", it also says what is missing at home. */
export function Ingredients({ ingredients, items }: { ingredients: Ingredient[]; items?: Item[] }) {
  return (
    <ul className="ingredients">
      {ingredients.map((ingredient) => (
        <li key={ingredient.id}>
          <bdi>{ingredient.name}</bdi>
          <div>
            <Amount ingredient={ingredient} />
            {items && <StockNote ingredient={ingredient} items={items} />}
          </div>
        </li>
      ))}
    </ul>
  )
}

const stockText = {
  missing: 'recipe.isMissing',
  short: 'recipe.isShort',
  check: 'recipe.isCheck',
} satisfies Record<string, TextKey>

/** Says so when the pantry doesn't have enough. */
function StockNote({ ingredient, items }: { ingredient: Ingredient; items: Item[] }) {
  const { t } = useSettings()
  const stock = stockOf(ingredient, items)
  return stock !== 'enough' && <small className="error">{t(stockText[stock])}</small>
}

export function Amount({ ingredient }: { ingredient: Ingredient }) {
  const { t, locale } = useSettings()
  const { quantity, unit } = ingredient
  if (unit === 'to_taste' || quantity === null) return <span className="muted">{t('unit.to_taste')}</span>
  const number = (value: number) => value.toLocaleString(locale, { maximumFractionDigits: 3 })
  return (
    <span className="muted">
      {number(quantity)} {t(unitText(unit, quantity))}
      {unit === 'cup' && ` (${number(Math.round(quantity * ML_PER_CUP))} ${t('unit.ml')})`}
    </span>
  )
}
