import { useState } from 'react'
import { Link, useLocation } from 'react-router'
import type { TextKey } from '../i18n/en.ts'
import type { BuiltInCake } from '../lib/cakes.ts'
import type { Item } from '../lib/pantry.ts'
import type { RecipeSummary } from '../lib/recipes.ts'
import { matchRecipe } from '../lib/suggest.ts'
import { useSettings } from '../settings.tsx'
import { FavoriteButton } from './FavoriteButton.tsx'

interface Props {
  recipes: (RecipeSummary | BuiltInCake)[]
  /** What is at home, to say what is missing. Left out while it loads. */
  items?: Item[]
  reload: () => Promise<void>
}

export function RecipeList({ recipes, items, reload }: Props) {
  const { t } = useSettings()
  const { pathname, search } = useLocation()
  const [error, setError] = useState<TextKey | null>(null)
  return (
    <>
      {error && (
        <p role="alert" className="error">
          {t(error)}
        </p>
      )}
      <ul className="items">
        {recipes.map((recipe) => (
          <li className="card row" key={recipe.id}>
            <Link to={`/${'favorites' in recipe ? 'recipes' : 'cakes'}/${recipe.id}`} state={{ back: pathname + search }}>
              <bdi className="name">{recipe.title}</bdi>
              <small>
                <About recipe={recipe} items={items} />
              </small>
            </Link>
            {'favorites' in recipe && (
              <div className="icons">
                <FavoriteButton recipe={recipe} reload={reload} onError={setError} />
              </div>
            )}
          </li>
        ))}
      </ul>
    </>
  )
}

/** "15 min · All in stock", or what is missing. */
function About({ recipe, items }: { recipe: RecipeSummary | BuiltInCake; items?: Item[] }) {
  const { t, language } = useSettings()
  const names = (list: string[]) => list.join(language === 'ar' ? '، ' : ', ')
  const parts: string[] = []
  if (recipe.time_minutes) parts.push(t('recipe.minutes', { number: String(recipe.time_minutes) }))
  if (items && recipe.ingredients.length > 0) {
    const { missing, short, check } = matchRecipe(recipe.ingredients, items)
    if (missing.length) parts.push(t('recipe.missing', { names: names(missing) }))
    if (short.length) parts.push(t('recipe.short', { names: names(short) }))
    if (check.length) parts.push(t('recipe.check', { names: names(check) }))
    if (!missing.length && !short.length && !check.length) parts.push(t('recipe.allInStock'))
  }
  return parts.join(' · ')
}
