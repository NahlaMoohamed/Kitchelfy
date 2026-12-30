import { expect, test } from 'vitest'
import type { Item, Unit } from './pantry.ts'
import type { RecipeUnit } from './recipes.ts'
import { convert, matchRecipe, planUse, stockOf, suggest, suggestCakes } from './suggest.ts'

const day = '2026-12-30'
const item = (name: string, quantity: number, unit: Unit, expiry_date: string | null = null): Item => ({
  id: name + quantity + unit,
  quantity,
  unit,
  expiry_date,
  product: { name, category: 'other' },
  location: null,
})
const need = (name: string, quantity: number | null, unit: RecipeUnit) => ({ name, quantity, unit })

test('only units of the same kind are converted', () => {
  expect(convert(1.5, 'kg', 'g')).toBe(1500)
  expect(convert(1, 'cup', 'ml')).toBe(240)
  expect(convert(3, 'tsp', 'tbsp')).toBe(1)
  expect(convert(1, 'cup', 'g')).toBeNull()
  expect(convert(1, 'pack', 'piece')).toBeNull()
})

test('an ingredient is compared with everything of that name at home', () => {
  const stock = (quantity: number, unit: RecipeUnit, ...items: Item[]) =>
    stockOf(need('Milk', quantity, unit), items, day)
  expect(stock(2, 'cup', item('milk ', 0.5, 'l'))).toBe('enough')
  expect(stock(1, 'l', item('Milk', 0.5, 'l'), item('Milk', 500, 'ml'))).toBe('enough')
  expect(stock(2, 'l', item('Milk', 1, 'l'))).toBe('short')
  expect(stock(1, 'cup', item('Milk', 1, 'pack'))).toBe('check')
  expect(stock(1, 'cup', item('Fresh milk', 1, 'l'))).toBe('missing')
  // Expired food doesn't count, but its last day does.
  expect(stock(1, 'cup', item('Milk', 1, 'l', '2026-12-29'))).toBe('missing')
  expect(stock(1, 'cup', item('Milk', 1, 'l', day))).toBe('enough')
  expect(stockOf(need('أرز', 1, 'kg'), [item('ارز', 1, 'kg')], day)).toBe('enough')
  expect(stockOf(need('Salt', null, 'to_taste'), [], day)).toBe('enough')
})

test('suggestions put the best match first, then what saves expiring food', () => {
  const items = [item('Rice', 1, 'kg'), item('Spinach', 200, 'g', '2026-12-31'), item('Egg', 6, 'piece')]
  const recipe = (title: string, ...ingredients: ReturnType<typeof need>[]) => ({ title, ingredients })
  const all = [
    recipe('Half', need('Rice', 100, 'g'), need('Sugar', 10, 'g')),
    recipe('Boiled eggs', need('Egg', 2, 'piece')),
    recipe('Omelette', need('Egg', 2, 'piece'), need('Spinach', 100, 'g')),
    recipe('Nothing at home', need('Beef', 1, 'kg')),
    recipe('Only salt', need('Salt', null, 'to_taste')),
    recipe('Empty'),
  ]
  expect(suggest(all, items, day).map(({ title }) => title)).toEqual(['Omelette', 'Boiled eggs', 'Half'])
  expect(matchRecipe(all[0]!.ingredients, items, day)).toMatchObject({ missing: ['Sugar'], share: 0.5 })
})

test('water is always at home', () => {
  for (const name of ['Water', 'warm water', 'Water (boiling)', 'ماء', 'الماء', 'ماء دافئ', 'مياه ساخنة'])
    expect(stockOf(need(name, 2, 'cup'), [], day), name).toBe('enough')
  for (const name of ['Rose water', 'Coconut water', 'Watermelon', 'ماء الورد', 'ماء زهر'])
    expect(stockOf(need(name, 2, 'cup'), [], day), name).toBe('missing')
  const soup = [need('Water', 1, 'l'), need('Lentils', 200, 'g')]
  expect(matchRecipe(soup, [], day)).toMatchObject({ missing: ['Lentils'], share: 0 })
  expect(matchRecipe(soup, [item('Lentils', 1, 'kg')], day).share).toBe(1)
})

test('birthday cakes are the own ones first, without a second copy of a saved one', () => {
  const own = (title: string, is_cake: boolean) => ({ title, is_cake, ingredients: [need('Flour', 1, 'kg')] })
  const builtIn = ['Chocolate', 'Lemon', 'Basbousa'].map((title) => ({ title, ingredients: [need('Egg', 1, 'piece')] }))
  const titles = (recipes: ReturnType<typeof own>[]) =>
    suggestCakes(recipes, builtIn, [item('Egg', 6, 'piece')], day).map(({ title }) => title)
  expect(titles([own('Soup', false)])).toEqual(['Basbousa', 'Chocolate', 'Lemon'])
  expect(titles([own('Carrot', true), own('chocolate', true)])).toEqual(['Carrot', 'chocolate', 'Basbousa'])
})

test('cooking takes from the pantry what the recipe needs', () => {
  const plan = (ingredients: ReturnType<typeof need>[], ...items: Item[]) => {
    const { uses, missing } = planUse(ingredients, items, day)
    return [...uses.map(({ item: { id }, used }) => `${id} ${used}`), ...missing.map((name) => `no ${name}`)]
  }
  expect(plan([need('Rice', 100, 'g'), need('Milk', 1, 'cup')], item('Rice', 1, 'kg'), item('Milk', 1, 'l'))).toEqual([
    'Rice1kg 0.1', 'Milk1l 0.24',
  ])
  // The first pack is finished before the next one is opened.
  expect(plan([need('Rice', 1.2, 'kg')], item('Rice', 500, 'g', day), item('Rice', 2, 'kg'))).toEqual(['Rice500g 500', 'Rice2kg 0.7'])
  expect(plan([need('Rice', 3, 'kg')], item('Rice', 1, 'kg'))).toEqual(['Rice1kg 1'])
  // Named twice in the recipe, for example for the cake and for the syrup.
  expect(plan([need('Sugar', 100, 'g'), need('Sugar', 50, 'g')], item('Sugar', 1, 'kg'))).toEqual(['Sugar1kg 0.15'])
  // Units that can't be compared are asked about, but only when they are needed.
  expect(plan([need('Milk', 1, 'cup')], item('Milk', 1, 'pack'))).toEqual(['Milk1pack null'])
  expect(plan([need('Milk', 1, 'cup')], item('Milk', 1, 'pack'), item('Milk', 1, 'l'))).toEqual(['Milk1l 0.24'])
  expect(plan([need('Salt', null, 'to_taste')], item('Salt', 1, 'kg'))).toEqual(['Salt1kg null'])
  expect(plan([need('Salt', null, 'to_taste'), need('Water', 1, 'l'), need('Egg', 2, 'piece')], item('Egg', 6, 'piece', '2026-12-29'))).toEqual(['no Egg'])
})
