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

const words = (name: string) => searchable(name).split(/[^\p{L}\p{M}]+/u).filter(Boolean)
const WATER = new Set(words('water ماء الماء مياه المياه موية مويه'))
const KIND_OF_WATER = new Set(
  words(
    `hot warm lukewarm cold cool iced boiling boiled tap drinking plain fresh filtered room temperature
    ساخن ساخنة حار حارة دافئ دافئة فاتر فاترة بارد باردة مثلج مثلجة مغلي مغلية عادي عادية نقي نقية للشرب`,
  ),
)

/** Plain water is always at home, so nobody has to add it. Rose water and the like are not plain water. */
function isWater({ name }: Ingredient): boolean {
  const all = words(name)
  return all.some((word) => WATER.has(word)) && all.every((word) => WATER.has(word) || KIND_OF_WATER.has(word))
}

/** Items that can still be used and have the same name as the ingredient. */
function sameName(ingredient: Ingredient, items: Item[], day: string): Item[] {
  const name = searchable(ingredient.name)
  return items.filter(
    (item) => searchable(item.product.name) === name && freshness(item.expiry_date, day) !== 'expired',
  )
}

/** An item that a recipe used. The amount is in the item's own unit, or null when it can't be worked out. */
export interface Use<I extends Ingredient = Ingredient> {
  item: Item
  used: number | null
  ingredient: I
}

const rounded = (quantity: number) => Math.round(quantity * 1000) / 1000

/** What cooking the recipe takes from the pantry, the soonest to expire first, and what isn't there. */
export function planUse<I extends Ingredient>(ingredients: I[], items: Item[], day = today()) {
  const uses = new Map<string, Use<I>>()
  const missing: string[] = []
  for (const ingredient of ingredients) {
    if (isWater(ingredient)) continue
    const found = sameName(ingredient, items, day)
    const measured = ingredient.unit !== 'to_taste' && ingredient.quantity !== null
    if (found.length === 0 && measured) missing.push(ingredient.name)
    let needed = measured ? ingredient.quantity! : 0
    const unclear: Item[] = []
    for (const item of found) {
      const wanted = measured ? convert(needed, ingredient.unit, item.unit) : null
      if (wanted === null) {
        unclear.push(item)
        continue
      }
      // The recipe may name the same thing twice.
      const before = uses.get(item.id)?.used ?? 0
      const taken = rounded(Math.min(wanted, item.quantity - before))
      if (taken <= 0) continue
      uses.set(item.id, { item, ingredient, used: rounded(before + taken) })
      needed -= convert(taken, item.unit, ingredient.unit)!
    }
    // Only asks about the others when the rest wasn't enough.
    if (!measured || needed > 0.001)
      for (const item of unclear) if (!uses.has(item.id)) uses.set(item.id, { item, ingredient, used: null })
  }
  return { uses: [...uses.values()], missing }
}

/** Whether there is enough at home. "check" means the units can't be compared. */
export function stockOf(ingredient: Ingredient, items: Item[], day = today()): Stock {
  const { quantity, unit } = ingredient
  // Things like salt are never reported as missing.
  if (unit === 'to_taste' || quantity === null || isWater(ingredient)) return 'enough'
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
    // Water alone is no reason to suggest a recipe.
    if (ingredient.unit === 'to_taste' || isWater(ingredient)) continue
    measured += 1
    const stock = stockOf(ingredient, items, day)
    if (stock !== 'enough') match[stock].push(ingredient.name)
  }
  if (measured > 0) match.share = 1 - (match.short.length + match.missing.length) / measured
  match.expiring = expiring.size
  return match
}

/** The best match with the pantry first, then the one that saves more expiring items. */
function rank<T extends Suggestable>(
  recipes: T[],
  items: Item[],
  day: string,
) {
  return recipes
    .map((recipe) => ({ recipe, match: matchRecipe(recipe.ingredients, items, day) }))
    .sort(
      (a, b) =>
        b.match.share - a.match.share ||
        b.match.expiring - a.match.expiring ||
        a.recipe.title.localeCompare(b.recipe.title),
    )
}

type Suggestable = { title: string; ingredients: Ingredient[] }

/** Recipes that use something at home, the best first. */
export const suggest = <T extends Suggestable>(recipes: T[], items: Item[], day = today()): T[] =>
  rank(recipes, items, day)
    .filter(({ match }) => match.share > 0)
    .map(({ recipe }) => recipe)

const MOST_CAKES = 3

/** Cakes for a birthday: the household's own first, then the ones that come with the app. */
export function suggestCakes<A extends Suggestable & { is_cake: boolean }, B extends Suggestable>(
  recipes: A[],
  builtIn: B[],
  items: Item[],
  day = today(),
): (A | B)[] {
  const own = recipes.filter((recipe) => recipe.is_cake)
  const titles = new Set(own.map(({ title }) => searchable(title)))
  // One that was saved is in the household's own list already.
  const others = builtIn.filter(({ title }) => !titles.has(searchable(title)))
  return [...rank(own, items, day), ...rank(others, items, day)].map(({ recipe }) => recipe).slice(0, MOST_CAKES)
}
