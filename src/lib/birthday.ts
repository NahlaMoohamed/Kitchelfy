import { today } from './expiry.ts'

/** Both dates look like 2026-12-30. 29 February is celebrated on the 28th in shorter years. */
export function isBirthday(birthday: string, day = today()): boolean {
  const year = Number(day.slice(0, 4))
  const leapYear = new Date(year, 1, 29).getMonth() === 1
  const date = birthday.slice(5)
  return day.slice(5) === (date === '02-29' && !leapYear ? '02-28' : date)
}
