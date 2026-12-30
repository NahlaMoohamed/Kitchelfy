import type { Item } from '../lib/pantry.ts'
import { minutesOf, type Recipe } from '../lib/recipes.ts'
import { useSettings } from '../settings.tsx'
import { Ingredients } from './Ingredients.tsx'

/** "60 min · Serves 12" */
export function RecipeFacts({ recipe }: { recipe: Pick<Recipe, 'time_minutes' | 'servings'> }) {
  const { t } = useSettings()
  const parts = [
    recipe.time_minutes && t('recipe.minutes', { number: String(recipe.time_minutes) }),
    recipe.servings && t('recipe.serves', { number: String(recipe.servings) }),
  ].filter(Boolean)
  return parts.length > 0 && <p className="muted">{parts.join(' · ')}</p>
}

/** The ingredients and the steps. */
export function RecipeContent({ recipe, items }: { recipe: Pick<Recipe, 'ingredients' | 'steps'>; items?: Item[] }) {
  const { t } = useSettings()
  return (
    <>
      {recipe.ingredients.length > 0 && (
        <section className="card">
          <h2>{t('recipe.ingredients')}</h2>
          <Ingredients ingredients={recipe.ingredients} items={items} />
        </section>
      )}
      {recipe.steps.length > 0 && (
        <>
          <h2>{t('recipe.steps')}</h2>
          <ol className="steps">
            {recipe.steps.map((step) => (
              <li className="card" key={step.id} dir="auto">
                {step.instruction}
                {step.timer_seconds && (
                  <small>{t('recipe.minutes', { number: String(minutesOf(step.timer_seconds)) })}</small>
                )}
              </li>
            ))}
          </ol>
        </>
      )}
    </>
  )
}
