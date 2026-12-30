/** Items that expire within this many days are marked as "use soon". */
export const SOON_DAYS = 3

const DAY = 24 * 60 * 60 * 1000

/** Today on this device, written like the database writes dates: 2026-12-30. */
export function today(now = new Date()): string {
  const pad = (part: number) => String(part).padStart(2, '0')
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`
}

/** Whole days from today to the date. Negative when the date has passed. */
export function daysUntil(date: string, from = today()): number {
  // Both are read as UTC midnight, so clock changes cannot shift the count.
  return Math.round((Date.parse(date) - Date.parse(from)) / DAY)
}

export type Freshness = 'expired' | 'soon' | 'fine'

/** An item can still be used on its expiry date, so it expires the day after. */
export function freshness(date: string | null, from = today()): Freshness {
  if (!date) return 'fine'
  const days = daysUntil(date, from)
  if (days < 0) return 'expired'
  return days <= SOON_DAYS ? 'soon' : 'fine'
}

/** "tomorrow", "in 5 days", "in 8 months", "yesterday", in the given language. */
export function relativeDay(date: string, locale: string, from = today()): string {
  const days = daysUntil(date, from)
  const format = new Intl.RelativeTimeFormat(locale, { numeric: 'auto' })
  const size = Math.abs(days)
  if (size < 60) return format.format(days, 'day')
  if (size < 730) return format.format(Math.round(days / 30.44), 'month')
  return format.format(Math.round(days / 365.25), 'year')
}
