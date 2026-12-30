import { useState } from 'react'
import { Link } from 'react-router'
import { listRecipes } from '../lib/recipes.ts'
import { searchable } from '../lib/search.ts'
import { useList } from '../lib/useList.ts'
import { useSettings } from '../settings.tsx'

export function Recipes() {
  const { t } = useSettings()
  const { rows: recipes, error } = useList(listRecipes)
  const [search, setSearch] = useState('')
  const shown = recipes?.filter((recipe) => searchable(recipe.title).includes(searchable(search)))
  return (
    <>
      <h1>{t('nav.recipes')}</h1>
      <Link to="/recipes/new" className="primary">
        {t('recipe.new')}
      </Link>
      {recipes && recipes.length > 0 && (
        <input
          type="search"
          className="search"
          aria-label={t('pantry.search')}
          placeholder={t('pantry.search')}
          value={search}
          onChange={(event) => setSearch(event.target.value)}
        />
      )}
      {error && (
        <p role="alert" className="error">
          {t(error)}
        </p>
      )}
      {!recipes && !error && <p className="empty">{t('common.loading')}</p>}
      {shown?.length === 0 && <p className="empty">{t(recipes?.length ? 'pantry.noMatch' : 'recipe.empty')}</p>}
      {shown?.map((recipe) => (
        <Link to={`/recipes/${recipe.id}`} className="card row" key={recipe.id}>
          <div>
            <bdi>{recipe.title}</bdi>
            {recipe.time_minutes && (
              <small>{t('recipe.minutes', { number: String(recipe.time_minutes) })}</small>
            )}
          </div>
          <span className="chevron" aria-hidden="true" />
        </Link>
      ))}
    </>
  )
}
