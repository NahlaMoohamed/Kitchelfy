import { expect, test } from 'vitest'
import { clock } from './timer.ts'

test('time left is written like a clock', () => {
  expect(clock(65_000)).toBe('1:05')
  expect(clock(400)).toBe('0:01')
  expect(clock(-5)).toBe('0:00')
  expect(clock(3_600_000 + 65_000)).toBe('1:01:05')
})
