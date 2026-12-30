import { ar } from '../i18n/ar.ts'
import { en, type TextKey } from '../i18n/en.ts'
import { errorText } from './errors.ts'
import { today } from './expiry.ts'
import { readNumber } from './numbers.ts'
import { CATEGORIES, UNITS, type Category, type Unit } from './pantry.ts'
import { searchable } from './search.ts'
import type { Cell } from './sheet.ts'
import { db } from './supabase.ts'

/** An item as the database function expects it. */
export interface NewItem {
  name: string
  quantity: number
  unit: Unit
  category: Category | null
  location: string | null
  expiry_date: string | null
  price_aed: number | null
  store: string | null
  purchased_on: string | null
}

export interface ReadFile {
  items: NewItem[]
  /** Rows that can't be added, with their number in the file. */
  problems: { row: number; name: string; problem: TextKey }[]
  /** Titles of columns that this app has no place for. */
  unused: string[]
}

export const MOST_ITEMS = 1000

// Letters and numbers only, so that "Total price (AED)" and "total price aed" are the same.
const plain = (text: Cell) => searchable(String(text)).replace(/[^\p{L}\p{N}]+/gu, ' ').trim()
const lookup = <T extends string>(list: Record<T, string[]>) =>
  new Map((Object.entries(list) as [T, string[]][]).flatMap(([key, names]) => names.map((name) => [plain(name), key])))
const both = (key: TextKey) => [en[key], ar[key]]

const COLUMNS = lookup({
  name: [...both('item.name'), 'item', 'item name', 'product', 'product name', 'الصنف', 'المنتج', 'اسم الصنف', 'اسم المنتج'],
  quantity: [...both('item.quantity'), 'qty', 'amount', 'count', 'العدد'],
  unit: [...both('item.unit'), 'units'],
  category: [...both('item.category'), 'type', 'التصنيف', 'النوع'],
  location: [...both('item.location'), 'place', 'storage', 'stored in', 'مكان التخزين', 'الموقع'],
  expires: [...both('item.expiresOn'), 'expiry', 'expiry date', 'expiration date', 'expires', 'best before', 'الصلاحية', 'تاريخ الانتهاء', 'تاريخ الصلاحية'],
  price: [...both('item.price'), 'price', 'total price', 'price aed', 'cost', 'السعر', 'السعر الإجمالي'],
  store: [...both('item.store'), 'store', 'shop', 'supermarket', 'المحل', 'السوبرماركت'],
  bought: [...both('item.boughtOn'), 'purchase date', 'date bought', 'bought', 'purchased on', 'الشراء'],
})
type Column = typeof COLUMNS extends Map<string, infer T> ? T : never

const EXTRA_UNITS: Partial<Record<Unit, string[]>> = {
  piece: ['pieces', 'pcs', 'pc', 'each', 'قطعة', 'قطع', 'حبات'],
  pack: ['packs', 'packet', 'packets', 'box', 'bag', 'bottle', 'can', 'jar', 'carton', 'علبة', 'علب', 'كيس', 'زجاجة', 'كرتون', 'باكيت'],
  g: ['gram', 'grams', 'gm', 'غرام', 'جرام', 'جم'],
  kg: ['kilo', 'kilos', 'kilogram', 'kilograms', 'kgs', 'كيلو', 'كيلوغرام', 'كيلوجرام', 'كجم'],
  ml: ['milliliter', 'milliliters', 'millilitre', 'millilitres', 'ملل', 'مليلتر'],
  l: ['liter', 'liters', 'litre', 'litres', 'ltr', 'ل'],
  cup: ['cups', 'أكواب'],
  tbsp: ['tablespoon', 'tablespoons'],
  tsp: ['teaspoon', 'teaspoons'],
}
const UNIT_NAMES = lookup(
  Object.fromEntries(UNITS.map((unit) => [unit, [unit, ...both(`unit.${unit}`), ...(EXTRA_UNITS[unit] ?? [])]])) as Record<Unit, string[]>,
)
const CATEGORY_NAMES = lookup(
  Object.fromEntries(CATEGORIES.map((one) => [one, [one, ...both(`category.${one}`)]])) as Record<Category, string[]>,
)

/** A number that may have commas between thousands. */
function amount(cell: Cell): number | null {
  if (typeof cell === 'number') return cell
  const text = cell.trim()
  return readNumber(/^\d{1,3}(,\d{3})+(\.\d+)?$/.test(text) ? text.replaceAll(',', '') : text)
}

/** Reads a date, with the day before the month. Returns undefined when it isn't one. */
export function readDate(cell: Cell): string | null | undefined {
  if (cell === '') return null
  if (typeof cell === 'number') {
    // Excel counts days, starting so that 1 January 1970 is 25569. This allows 1982 to 2119.
    if (cell < 30_000 || cell > 80_000) return undefined
    return new Date((Math.floor(cell) - 25_569) * 86_400_000).toISOString().slice(0, 10)
  }
  const text = cell.trim().replace(/[٠-٩]/g, (digit) => String(digit.charCodeAt(0) - 0x0660))
  if (!text) return null
  const yearFirst = /^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})(?:[T ].*)?$/.exec(text)
  const dayFirst = /^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4}|\d{2})$/.exec(text)
  const [year, month, day] = yearFirst
    ? [yearFirst[1]!, yearFirst[2]!, yearFirst[3]!]
    : dayFirst
      ? [dayFirst[3]!.padStart(4, '20'), dayFirst[2]!, dayFirst[1]!]
      : []
  if (!year || !month || !day) return undefined
  const date = `${year}-${month.padStart(2, '0')}-${day.padStart(2, '0')}`
  // Dates such as 31 February move to another day, or are not dates at all.
  const parsed = new Date(`${date}T00:00:00Z`)
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().startsWith(date) ? date : undefined
}

/** Finds the items in a sheet. Returns a text when the sheet can't be used at all. */
export function readItems(rows: Cell[][], day = today()): ReadFile | TextKey {
  // The titles may have a few lines above them.
  const top = rows.slice(0, 20).findIndex((row) => row.some((cell) => COLUMNS.get(plain(cell)) === 'name'))
  if (top < 0) return 'import.noName'
  const titles = rows[top]!
  const place = new Map<Column, number>()
  const unused: string[] = []
  titles.forEach((title, index) => {
    const column = COLUMNS.get(plain(title))
    if (column && !place.has(column)) place.set(column, index)
    else if (String(title).trim()) unused.push(String(title).trim())
  })

  const file: ReadFile = { items: [], problems: [], unused }
  rows.slice(top + 1).forEach((row, index) => {
    const cell = (column: Column): Cell => row[place.get(column) ?? -1] ?? ''
    const text = (column: Column) => String(cell(column)).trim().replace(/\s+/g, ' ')
    if (![...place.keys()].some(text)) return
    const item = readRow(cell, text, day)
    if (typeof item === 'string') file.problems.push({ row: top + index + 2, name: text('name'), problem: item })
    else file.items.push(item)
  })
  if (file.items.length + file.problems.length === 0) return 'import.empty'
  if (file.items.length > MOST_ITEMS) return 'import.tooMany'
  return file
}

function readRow(cell: (column: Column) => Cell, text: (column: Column) => string, day: string): NewItem | TextKey {
  const name = text('name')
  if (!name) return 'import.needsName'
  if (name.length > 120 || text('location').length > 60 || text('store').length > 80) return 'import.tooLong'

  // "2 kg" in one cell works too.
  const together = /^([\d.,٠-٩٫]+)\s*(\p{L}.*)$/u.exec(text('quantity'))
  const quantity = text('quantity') ? amount(together ? together[1]! : cell('quantity')) : 1
  if (quantity === null || quantity < 0.001 || quantity >= 1e9) return 'item.badQuantity'
  const unitName = text('unit') || together?.[2] || ''
  const unit = unitName ? UNIT_NAMES.get(plain(unitName)) : 'piece'
  if (!unit) return 'import.badUnit'

  const expiry = readDate(cell('expires'))
  const bought = readDate(cell('bought'))
  if (expiry === undefined || bought === undefined) return 'import.badDate'
  if (bought && bought > day) return 'import.future'

  const priceCell = cell('price')
  const price = text('price') ? amount(typeof priceCell === 'number' ? priceCell : priceCell.replace(/aed|dhs?|د\.?إ\.?|درهم/gi, '')) : null
  if (text('price') && (price === null || price < 0 || price >= 1e8)) return 'item.badPrice'
  const store = text('store') || null

  return {
    name,
    quantity: Math.round(quantity * 1000) / 1000,
    unit,
    category: CATEGORY_NAMES.get(plain(text('category'))) ?? null,
    location: text('location') || null,
    expiry_date: expiry,
    price_aed: price === null ? null : Math.round(price * 100) / 100,
    store,
    // A price or store needs a date. Without one it counts as bought today, as in the form.
    purchased_on: bought ?? (price !== null || store ? day : null),
  }
}

export async function importItems(householdId: string, items: NewItem[]): Promise<TextKey | null> {
  const { error } = await db().rpc('import_pantry_items', { p_household_id: householdId, p_items: items })
  if (!error) return null
  const text = errorText(error)
  // The answer may be lost after everything was saved.
  return text === 'error.connection' ? 'import.unsure' : text
}
