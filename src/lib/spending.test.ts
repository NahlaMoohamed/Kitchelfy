import { expect, test } from 'vitest'
import { addMonths, sumUp } from './spending.ts'

test('months continue across years', () => {
  expect(addMonths('2026-12', 1)).toBe('2027-01')
  expect(addMonths('2026-01', -1)).toBe('2025-12')
})

test('prices are added up per store, exactly', () => {
  const at = (name: string | null, ...prices: (number | null)[]) => ({
    store: name === null ? null : { name },
    lines: prices.map((price_aed) => ({ price_aed })),
  })
  expect(sumUp([at('Lulu', 0.1), at(null, 5, null), at('Lulu', 0.2), at('Spinneys', 7.5), at('Carrefour', null)])).toEqual({
    total: 12.8,
    stores: [
      { name: 'Spinneys', total: 7.5 },
      { name: null, total: 5 },
      { name: 'Lulu', total: 0.3 },
    ],
    unpriced: 2,
  })
  expect(sumUp([])).toEqual({ total: 0, stores: [], unpriced: 0 })
})
