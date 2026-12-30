import { useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { RecipeList } from '../components/RecipeList.tsx'
import type { TextKey } from '../i18n/en.ts'
import { listItems } from '../lib/pantry.ts'
import { listRecipes } from '../lib/recipes.ts'
import { searchable } from '../lib/search.ts'
import { suggest } from '../lib/suggest.ts'
import { useList } from '../lib/useList.ts'
import { useSettings } from '../settings.tsx'

const TABS = ['suggested', 'all', 'favorites'] as const
const emptyText = {
  suggested: 'recipe.noSuggestions',
  all: 'pantry.noMatch',
  favorites: 'recipe.noFavorites',
} satisfies Record<(typeof TABS)[number], TextKey>

export function Recipes() {
  const { t } = useSettings()
  const { rows: recipes, error, reload } = useList(listRecipes)
  const { rows: items, error: itemsError } = useList(listItems)
  const [search, setSearch] = useState('')
  // Kept in the address, so it is still there after opening a recipe.
  const [params, setParams] = useSearchParams()
  const tab = TABS.find((name) => name === params.get('tab')) ?? 'suggested'

  const shown =
    tab === 'suggested'
      ? recipes && items && suggest(recipes, items)
      : recipes?.filter((recipe) =>
          tab === 'all'
            ? searchable(recipe.title).includes(searchable(search))
            : recipe.favorites.length > 0,
        )
  const failed = error ?? itemsError

  return (
    <>
      <h1>{t('nav.recipes')}</h1>
      <Link to="/recipes/new" className="primary">
        {t('recipe.new')}
      </Link>
      <div className="chips tabs" role="group" aria-label={t('recipe.show')}>
        {TABS.map((name) => (
          <button
            key={name}
            type="button"
            aria-pressed={tab === name}
            onClick={() => setParams({ tab: name }, { replace: true })}
          >
            {t(`recipe.tab.${name}`)}
          </button>
        ))}
      </div>
      {tab === 'all' && recipes && recipes.length > 0 && (
        <input
          type="search"
          className="search"
          aria-label={t('pantry.search')}
          placeholder={t('pantry.search')}
          value={search}
          onChange={(event) => setSearch(event.target.value)}
        />
      )}
      {failed && (
        <p role="alert" className="error">
          {t(failed)}
        </p>
      )}
      {!shown && !failed && <p className="empty">{t('common.loading')}</p>}
      {shown?.length === 0 && <p className="empty">{t(recipes?.length ? emptyText[tab] : 'recipe.empty')}</p>}
      {shown && shown.length > 0 && <RecipeList recipes={shown} items={items} reload={reload} />}
    </>
  )
}
