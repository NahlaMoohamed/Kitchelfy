import { expect, test } from 'vitest'
import { isBirthday } from './birthday.ts'
import { daysUntil, freshness, relativeDay, today } from './expiry.ts'
import { readNumber } from './numbers.ts'
import { searchable } from './search.ts'

const day = '2026-12-30'

test('expiry is judged by calendar days', () => {
  expect(freshness('2026-12-29', day)).toBe('expired')
  expect(freshness('2026-12-30', day)).toBe('soon')
  expect(freshness('2027-01-02', day)).toBe('soon')
  expect(freshness('2027-01-03', day)).toBe('fine')
  expect(freshness(null, day)).toBe('fine')
  expect(daysUntil('2027-01-01', day)).toBe(2)
  // Late evening is still the same day on this device.
  expect(today(new Date(2026, 11, 30, 23, 59))).toBe(day)
})

test('expiry is written in words', () => {
  expect(relativeDay('2026-12-31', 'en-GB', day)).toBe('tomorrow')
  expect(relativeDay('2027-01-04', 'en-GB', day)).toBe('in 5 days')
  expect(relativeDay('2027-08-30', 'en-GB', day)).toBe('in 8 months')
  expect(relativeDay('2026-12-31', 'ar-AE-u-nu-latn', day)).toBe('غدًا')
})

test('typed numbers are read, whatever the keyboard', () => {
  expect(readNumber('7.50')).toBe(7.5)
  expect(readNumber(' 0,5 ')).toBe(0.5)
  expect(readNumber('٢٫٥')).toBe(2.5)
  for (const bad of ['', '1 L', '-1', '1.2.3', 'abc']) expect(readNumber(bad)).toBeNull()
})

test('search ignores capitals and Arabic spelling variants', () => {
  expect(searchable(' Fresh MILK')).toBe('fresh milk')
  expect(searchable('أرُزّ')).toBe(searchable('ارز'))
  expect(searchable('جبنة')).toBe(searchable('جبنه'))
})

test('a birthday comes every year, also for 29 February', () => {
  expect(isBirthday('1990-12-30', day)).toBe(true)
  expect(isBirthday('1990-12-31', day)).toBe(false)
  expect(isBirthday('2000-02-29', '2027-02-28')).toBe(true)
  expect(isBirthday('2000-02-29', '2028-02-28')).toBe(false)
  expect(isBirthday('2000-02-29', '2028-02-29')).toBe(true)
})
