import { expect, test } from 'vitest'
import { readLink, readRecipe } from './recipes.ts'

test('a pasted link is found, cleaned and recognised', () => {
  expect(readLink('Look at this! https://www.instagram.com/reel/abc/?x=1 yum')).toEqual({
    url: 'https://www.instagram.com/reel/abc/?x=1',
    platform: 'instagram',
  })
  expect(readLink('http://youtu.be/abc')).toEqual({ url: 'https://youtu.be/abc', platform: 'youtube' })
  expect(readLink('example.com/cake')).toEqual({ url: 'https://example.com/cake', platform: 'other' })
  // A site that only looks like YouTube is not YouTube.
  expect(readLink('https://notyoutube.com/a')?.platform).toBe('other')
  for (const bad of ['cake', 'my nice cake.com recipe', 'javascript:alert(1)']) expect(readLink(bad)).toBeNull()
})

test('the recipe form is checked and empty rows are left out', () => {
  const form = (values: Record<string, string>) => {
    const data = new FormData()
    for (const [name, value] of Object.entries(values)) data.set(name, value)
    return data
  }
  const rice = { name: ' Rice ', quantity: '٢٫٥', unit: 'cup' } as const
  const empty = { name: '', quantity: '', unit: 'g' } as const
  const steps = [
    { instruction: 'Boil', minutes: '1.5' },
    { instruction: ' ', minutes: '' },
  ]
  expect(readRecipe(form({ title: 'Rice', time: '20' }), [rice, empty], steps)).toMatchObject({
    p_title: 'Rice',
    p_time_minutes: 20,
    p_servings: null,
    p_ingredients: [{ name: 'Rice', quantity: 2.5, unit: 'cup' }],
    p_is_cake: false,
    p_steps: [{ instruction: 'Boil', timer_seconds: 90 }],
  })
  expect(readRecipe(form({}), [{ ...empty, name: 'Salt', unit: 'to_taste' }], [])).toMatchObject({
    p_ingredients: [{ name: 'Salt', quantity: null, unit: 'to_taste' }],
  })
  expect(readRecipe(form({}), [{ ...rice, quantity: '' }], [])).toBe('recipe.badQuantity')
  expect(readRecipe(form({}), [{ ...rice, name: '' }], [])).toBe('recipe.needsName')
  expect(readRecipe(form({ time: '1.5' }), [], [])).toBe('recipe.badNumber')
  for (const minutes of ['0', 'ten', '9999'])
    expect(readRecipe(form({}), [], [{ instruction: 'Boil', minutes }])).toBe('recipe.badTimer')
  expect(readRecipe(form({ link: 'cake' }), [], [])).toBe('recipe.badLink')
})
