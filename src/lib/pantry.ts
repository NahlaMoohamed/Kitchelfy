import type { TextKey } from '../i18n/en.ts'
import { errorText } from './errors.ts'
import { readNumber } from './numbers.ts'
import { db } from './supabase.ts'

// These match the lists in the first migration. "To taste" is only for recipes.
export const UNITS = ['piece', 'pack', 'g', 'kg', 'ml', 'l', 'cup', 'tbsp', 'tsp'] as const
export const CATEGORIES = [
  'fruit_veg',
  'dairy_eggs',
  'meat_fish',
  'bakery',
  'grains_pasta',
  'canned',
  'frozen',
  'snacks',
  'drinks',
  'spices_sauces',
  'baking',
  'other',
] as const

export type Unit = (typeof UNITS)[number]
export type Category = (typeof CATEGORIES)[number]

/** The unit as written after a quantity: "0.5 pack", "1 pack", "2 packs", "2 kg". */
export function unitText(unit: Unit, quantity: number): TextKey {
  const counted = unit === 'piece' || unit === 'pack' || unit === 'cup'
  return counted && quantity > 1 ? `units.${unit}` : `unit.${unit}`
}

export interface Item {
  id: string
  quantity: number
  unit: Unit
  expiry_date: string | null
  product: { name: string; category: Category }
  location: { id: string; name: string } | null
}

/** What is at home now, the soonest to expire first. */
export const listItems = () =>
  db()
    .from('pantry_items')
    .select('id, quantity, unit, expiry_date, product:products(name, category), location:locations(id, name)')
    .eq('status', 'active')
    .order('expiry_date', { nullsFirst: false })
    .order('created_at')
    .overrideTypes<Item[], { merge: false }>()

/** An item with its purchase, for the edit screen. */
export interface ItemDetails extends Item {
  line: {
    price_aed: number | null
    purchase: { purchased_on: string; store: { name: string } | null }
  } | null
}

export const getItem = (id: string) =>
  db()
    .from('pantry_items')
    .select(
      'id, quantity, unit, expiry_date, product:products(name, category), location:locations(id, name), ' +
        'line:purchase_lines(price_aed, purchase:purchases(purchased_on, store:stores(name)))',
    )
    .eq('id', id)
    .eq('status', 'active')
    .overrideTypes<ItemDetails[], { merge: false }>()

export const listProducts = () =>
  db().from('products').select('name, category').order('name').overrideTypes<Item['product'][], { merge: false }>()

export const listStores = () =>
  db().from('stores').select('name').order('name').overrideTypes<{ name: string }[], { merge: false }>()

/** Turns the form into the values the database functions expect, or a text saying what to fix. */
export function readItem(values: FormData) {
  const text = (name: string) => String(values.get(name) ?? '').trim()
  const quantity = readNumber(text('quantity'))
  // The database keeps 3 decimals, so anything smaller would become zero.
  if (quantity === null || quantity < 0.001) return 'item.badQuantity' satisfies TextKey
  const price = text('price') ? readNumber(text('price')) : null
  if (text('price') && price === null) return 'item.badPrice' satisfies TextKey
  return {
    p_name: text('name'),
    p_category: text('category'),
    p_quantity: quantity,
    p_unit: text('unit'),
    p_location_id: text('location') || null,
    p_expiry_date: text('expires') || null,
    p_price_aed: price,
    p_store: text('store') || null,
    p_purchased_on: text('bought') || null,
  }
}

export async function addItem(householdId: string, values: FormData): Promise<TextKey | null> {
  const item = readItem(values)
  if (typeof item === 'string') return item
  const { error } = await db().rpc('add_pantry_item', { p_household_id: householdId, ...item })
  return error && errorText(error)
}

export async function updateItem(id: string, values: FormData): Promise<TextKey | null> {
  const item = readItem(values)
  if (typeof item === 'string') return item
  const { error } = await db().rpc('update_pantry_item', { p_item_id: id, ...item })
  return error && errorText(error)
}

/** Closes an item, or puts it back with "active". Its purchase history stays either way. */
export async function setStatus(id: string, status: 'active' | 'used' | 'wasted'): Promise<TextKey | null> {
  const { error } = await db().from('pantry_items').update({ status }).eq('id', id)
  return error && errorText(error)
}

/** Takes amounts off the pantry, or puts them back. The amounts are in each item's own unit. */
export async function takeItems(used: { id: string; quantity: number }[], undo = false): Promise<TextKey | null> {
  const { error } = await db().rpc('use_pantry_items', { p_used: used, p_undo: undo })
  const text = error && errorText(error)
  // The answer may be lost after everything was saved.
  return text === 'error.connection' ? 'cooked.unsure' : text
}

export async function deleteItem(id: string): Promise<TextKey | null> {
  const { error } = await db().rpc('delete_pantry_item', { p_item_id: id })
  return error && errorText(error)
}
