import { expect, test } from 'vitest'
import { builtInCakes } from './cakes.ts'

test('every cake can be saved, in both languages', () => {
  for (const language of ['en', 'ar'] as const)
    for (const cake of builtInCakes(language)) {
      expect(cake.title.length).toBeLessThanOrEqual(200)
      for (const { name, quantity, unit } of cake.ingredients) {
        expect(name).toBeTruthy()
        expect(quantity === null).toBe(unit === 'to_taste')
      }
    }
})
