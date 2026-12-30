import { db } from './supabase.ts'

export interface Purchase {
  store: { name: string } | null
  /** The price is what was paid for the whole line. */
  lines: { price_aed: number | null }[]
}

/** Moves a month, written like 2026-12, forward or back. */
export function addMonths(month: string, count: number): string {
  const [year = 0, number = 1] = month.split('-').map(Number)
  return new Date(Date.UTC(year, number - 1 + count, 1)).toISOString().slice(0, 7)
}

/** Everything bought in the month, also what is used up or thrown away by now. */
export const listPurchases = (month: string) =>
  db()
    .from('purchases')
    .select('store:stores(name), lines:purchase_lines(price_aed)')
    .gte('purchased_on', `${month}-01`)
    .lt('purchased_on', `${addMonths(month, 1)}-01`)
    .overrideTypes<Purchase[], { merge: false }>()

export interface Spending {
  total: number
  /** The most expensive first. A null name means that no store was given. */
  stores: { name: string | null; total: number }[]
  /** How many things have no price, and so are not in the total. */
  unpriced: number
}

export function sumUp(purchases: Purchase[]): Spending {
  // Counted in fils, because adding decimals such as 0.1 and 0.2 isn't exact.
  const byStore = new Map<string | null, number>()
  let [total, unpriced] = [0, 0]
  for (const { store, lines } of purchases)
    for (const { price_aed } of lines) {
      if (price_aed === null) {
        unpriced += 1
        continue
      }
      const fils = Math.round(price_aed * 100)
      const name = store?.name ?? null
      total += fils
      byStore.set(name, (byStore.get(name) ?? 0) + fils)
    }
  const stores = [...byStore].sort((a, b) => b[1] - a[1]).map(([name, sum]) => ({ name, total: sum / 100 }))
  return { total: total / 100, stores, unpriced }
}

export const money = (amount: number, locale: string) =>
  amount.toLocaleString(locale, { style: 'currency', currency: 'AED' })
