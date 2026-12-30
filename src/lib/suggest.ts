import { freshness, today } from './expiry.ts'
import type { Item } from './pantry.ts'
import type { Recipe, RecipeUnit } from './recipes.ts'
import { searchable } from './search.ts'

export const ML_PER_CUP = 240

// Units in one group can be compared, by turning both into g or ml. The others
// only compare with themselves: how much a cup or a piece weighs is not guessed.
const weight: Partial<Record<RecipeUnit, number>> = { g: 1, kg: 1000 }
const volume: Partial<Record<RecipeUnit, number>> = { ml: 1, l: 1000, cup: ML_PER_CUP, tbsp: 15, tsp: 5 }

/** The quantity in another unit, or null when the two can't be compared. */
export function convert(quantity: number, from: RecipeUnit, to: RecipeUnit): number | null {
  if (from === to) return quantity
  for (const group of [weight, volume]) {
    const [a, b] = [group[from], group[to]]
    if (a && b) return (quantity * a) / b
  }
  return null
}

type Ingredient = Pick<Recipe['ingredients'][number], 'name' | 'quantity' | 'unit'>
export type Stock = 'enough' | 'short' | 'missing' | 'check'

/** Items that can still be used and have the same name as the ingredient. */
function sameName(ingredient: Ingredient, items: Item[], day: string): Item[] {
  const name = searchable(ingredient.name)
  return items.filter(
    (item) => searchable(item.product.name) === name && freshness(item.expiry_date, day) !== 'expired',
  )
}

/** Whether there is enough at home. "check" means the units can't be compared. */
export function stockOf(ingredient: Ingredient, items: Item[], day = today()): Stock {
  const { quantity, unit } = ingredient
  // Things like salt are never reported as missing.
  if (unit === 'to_taste' || quantity === null) return 'enough'
  const found = sameName(ingredient, items, day)
  if (found.length === 0) return 'missing'
  const amounts = found.map((item) => convert(item.quantity, item.unit, unit))
  const total = amounts.reduce<number>((sum, amount) => sum + (amount ?? 0), 0)
  // The small margin absorbs rounding, such as three times a third.
  if (total >= quantity - 0.001) return 'enough'
  return amounts.includes(null) ? 'check' : 'short'
}

export interface Match {
  short: string[]
  missing: string[]
  check: string[]
  /** From 0 to 1: how many of the measured ingredients are at home. */
  share: number
  /** How many items that expire soon it would use. */
  expiring: number
}

export function matchRecipe(ingredients: Ingredient[], items: Item[], day = today()): Match {
  const match: Match = { short: [], missing: [], check: [], share: 0, expiring: 0 }
  const expiring = new Set<string>()
  let measured = 0
  for (const ingredient of ingredients) {
    for (const item of sameName(ingredient, items, day))
      if (freshness(item.expiry_date, day) === 'soon') expiring.add(item.id)
    if (ingredient.unit === 'to_taste') continue
    measured += 1
    const stock = stockOf(ingredient, items, day)
    if (stock !== 'enough') match[stock].push(ingredient.name)
  }
  if (measured > 0) match.share = 1 - (match.short.length + match.missing.length) / measured
  match.expiring = expiring.size
  return match
}

/** Recipes that use something at home: the best match first, then the one that saves more expiring items. */
export function suggest<T extends { title: string; ingredients: Ingredient[] }>(
  recipes: T[],
  items: Item[],
  day = today(),
): T[] {
  return recipes
    .map((recipe) => ({ recipe, match: matchRecipe(recipe.ingredients, items, day) }))
    .filter(({ match }) => match.share > 0)
    .sort(
      (a, b) =>
        b.match.share - a.match.share ||
        b.match.expiring - a.match.expiring ||
        a.recipe.title.localeCompare(b.recipe.title),
    )
    .map(({ recipe }) => recipe)
}
