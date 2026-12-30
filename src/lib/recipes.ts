import type { TextKey } from '../i18n/en.ts'
import { errorText } from './errors.ts'
import { readNumber } from './numbers.ts'
import { UNITS, type Unit } from './pantry.ts'
import { removePhoto, uploadPhoto } from './photos.ts'
import { db } from './supabase.ts'

export const RECIPE_UNITS = [...UNITS, 'to_taste'] as const
export type RecipeUnit = Unit | 'to_taste'

type Platform = 'instagram' | 'youtube' | 'other'

export interface RecipeSummary {
  id: string
  title: string
  time_minutes: number | null
  is_cake: boolean
  ingredients: { name: string; quantity: number | null; unit: RecipeUnit }[]
  /** One row when this person marked it, otherwise none. Other people's are not visible. */
  favorites: { user_id: string }[]
}

export interface Recipe extends RecipeSummary {
  photo_path: string | null
  servings: number | null
  source_url: string | null
  source_platform: Platform | null
  ingredients: { id: string; name: string; quantity: number | null; unit: RecipeUnit }[]
  steps: { id: string; instruction: string; timer_seconds: number | null }[]
}

export const listRecipes = () =>
  db()
    .from('recipes')
    .select(
      'id, title, time_minutes, is_cake, ingredients:recipe_ingredients(name, quantity, unit), ' +
        'favorites:recipe_favorites(user_id)',
    )
    .order('position', { referencedTable: 'ingredients' })
    .order('created_at', { ascending: false })
    .overrideTypes<RecipeSummary[], { merge: false }>()

export const getRecipe = (id: string) =>
  db()
    .from('recipes')
    .select(
      'id, title, photo_path, time_minutes, is_cake, servings, source_url, source_platform, ' +
        'ingredients:recipe_ingredients(id, name, quantity, unit), ' +
        'steps:recipe_steps(id, instruction, timer_seconds), favorites:recipe_favorites(user_id)',
    )
    .eq('id', id)
    .order('position', { referencedTable: 'ingredients' })
    .order('step_no', { referencedTable: 'steps' })
    .overrideTypes<Recipe[], { merge: false }>()

/** One ingredient as typed in the form. */
export interface IngredientInput {
  name: string
  quantity: string
  unit: RecipeUnit
}

export interface StepInput {
  instruction: string
  /** The timer, in minutes. Empty for none. */
  minutes: string
}

const MOST_MINUTES = 24 * 60

/** Seconds as minutes, for showing and editing. */
export const minutesOf = (seconds: number) => Number((seconds / 60).toFixed(3))

/**
 * Finds the link in what was pasted, which may have words around it, and says
 * where it leads. Returns null when there is no usable link.
 */
export function readLink(text: string): { url: string; platform: Platform } | null {
  const found = /https?:\/\/\S+/i.exec(text)?.[0] ?? text.trim()
  try {
    const url = new URL(/^https?:\/\//i.test(found) ? found : `https://${found}`)
    if (!url.hostname.includes('.') || /\s/.test(found)) return null
    url.protocol = 'https:'
    const on = (...sites: string[]) =>
      sites.some((site) => url.hostname === site || url.hostname.endsWith(`.${site}`))
    const platform = on('instagram.com', 'instagr.am')
      ? 'instagram'
      : on('youtube.com', 'youtu.be')
        ? 'youtube'
        : 'other'
    return { url: url.href, platform }
  } catch {
    return null
  }
}

/** Turns the form into what the database function expects, or a text saying what to fix. */
export function readRecipe(values: FormData, ingredients: IngredientInput[], steps: StepInput[]) {
  const text = (name: string) => String(values.get(name) ?? '').trim()
  // Whole numbers that fit the database column. Empty is allowed.
  const whole = (name: string) => (text(name) ? readNumber(text(name)) : null)
  const time = whole('time')
  const servings = whole('servings')
  const bad = (name: string, number: number | null) =>
    text(name) !== '' && (number === null || !Number.isInteger(number) || number < 1 || number > 9999)
  if (bad('time', time) || bad('servings', servings)) return 'recipe.badNumber' satisfies TextKey

  const link = text('link') ? readLink(text('link')) : null
  if (text('link') && !link) return 'recipe.badLink' satisfies TextKey

  const rows = []
  for (const { name, quantity, unit } of ingredients) {
    // Rows that were never filled in are left out.
    if (!name.trim() && !quantity.trim()) continue
    if (!name.trim()) return 'recipe.needsName' satisfies TextKey
    const amount = unit === 'to_taste' ? null : readNumber(quantity)
    if (unit !== 'to_taste' && (amount === null || amount < 0.001)) return 'recipe.badQuantity' satisfies TextKey
    rows.push({ name: name.trim(), quantity: amount, unit })
  }
  const timed = []
  for (const { instruction, minutes } of steps) {
    if (!instruction.trim()) continue
    const time = minutes.trim() ? readNumber(minutes) : null
    const seconds = time === null ? null : Math.round(time * 60)
    if (minutes.trim() && (!seconds || seconds > MOST_MINUTES * 60)) return 'recipe.badTimer' satisfies TextKey
    timed.push({ instruction, timer_seconds: seconds })
  }
  return {
    p_title: text('title'),
    p_time_minutes: time,
    p_servings: servings,
    p_source_url: link?.url ?? null,
    p_source_platform: link?.platform ?? null,
    p_is_cake: values.has('cake'),
    p_ingredients: rows,
    p_steps: timed,
  }
}

/** Saves a new recipe, or replaces the one with this id. Returns its id, or the text to show. */
export async function saveRecipe(
  householdId: string,
  id: string | null,
  recipe: Exclude<ReturnType<typeof readRecipe>, TextKey>,
): Promise<{ id: string } | { failed: TextKey }> {
  const { data, error } = await db().rpc('save_recipe', {
    p_household_id: householdId,
    p_recipe_id: id,
    ...recipe,
  })
  return error ? { failed: errorText(error) } : { id: data as string }
}

/** Puts a new photo on a saved recipe, or takes it off with null. */
export async function savePhoto(
  householdId: string,
  id: string,
  oldPath: string | null,
  photo: Blob | null,
): Promise<TextKey | null> {
  let path: string | null = null
  if (photo) {
    const uploaded = await uploadPhoto(householdId, photo)
    if ('failed' in uploaded) return uploaded.failed
    path = uploaded.path
  }
  const { error } = await db().from('recipes').update({ photo_path: path }).eq('id', id)
  // Whichever photo the recipe doesn't use now can go.
  const unused = error ? path : oldPath
  if (unused) await removePhoto(unused)
  return error && errorText(error)
}

export async function setFavorite(
  householdId: string,
  userId: string,
  recipeId: string,
  favorite: boolean,
): Promise<TextKey | null> {
  const table = db().from('recipe_favorites')
  const { error } = await (favorite
    ? table.insert({ household_id: householdId, user_id: userId, recipe_id: recipeId })
    : table.delete().eq('user_id', userId).eq('recipe_id', recipeId))
  // Already marked, for example on this person's other phone.
  return error && error.code !== '23505' ? errorText(error) : null
}

export async function deleteRecipe({ id, photo_path }: Recipe): Promise<TextKey | null> {
  const { error } = await db().from('recipes').delete().eq('id', id)
  if (error) return errorText(error)
  if (photo_path) await removePhoto(photo_path)
  return null
}
