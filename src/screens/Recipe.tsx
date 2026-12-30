import { useCallback, useState } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router'
import { BackLink } from '../components/BackLink.tsx'
import { ConfirmButton } from '../components/ConfirmButton.tsx'
import { FavoriteButton } from '../components/FavoriteButton.tsx'
import { RecipeForm } from '../components/RecipeForm.tsx'
import type { TextKey } from '../i18n/en.ts'
import { listItems, unitText, type Item } from '../lib/pantry.ts'
import { usePhotoLink } from '../lib/photos.ts'
import { deleteRecipe, getRecipe, type Recipe as RecipeDetails } from '../lib/recipes.ts'
import { ML_PER_CUP, stockOf } from '../lib/suggest.ts'
import { useList } from '../lib/useList.ts'
import { useSettings } from '../settings.tsx'

/** Loads the recipe in the address. "message" is what to show until it is there. */
function useRecipe() {
  const { t } = useSettings()
  const { id = '' } = useParams()
  const { rows, error, reload } = useList(useCallback(() => getRecipe(id), [id]))
  const recipe = rows?.[0]
  const message =
    error || (rows && !recipe) ? (
      <p role="alert" className="error">
        {t(error ?? 'error.changed')}
      </p>
    ) : (
      !recipe && <p className="empty">{t('common.loading')}</p>
    )
  return { id, recipe, message, reload }
}

export function Recipe() {
  const { t } = useSettings()
  const { id, recipe, message, reload } = useRecipe()
  const { rows: items } = useList(listItems)
  const [error, setError] = useState<TextKey | null>(null)
  const { state } = useLocation()
  const photo = usePhotoLink(recipe?.photo_path)
  return (
    <>
      <BackLink to={(state as { back?: string } | null)?.back ?? '/recipes'} />
      {message}
      {recipe && (
        <>
          <div className="row">
            <h1>
              <bdi>{recipe.title}</bdi>
            </h1>
            <FavoriteButton recipe={recipe} reload={reload} onError={setError} />
          </div>
          {error && (
            <p role="alert" className="error">
              {t(error)}
            </p>
          )}
          {recipe.photo_path && <div className="photo">{photo && <img src={photo} alt={recipe.title} />}</div>}
          <About recipe={recipe} />
          {recipe.source_url && (
            <a className="secondary" href={recipe.source_url} target="_blank" rel="noreferrer">
              {t(`recipe.watch.${recipe.source_platform ?? 'other'}`)}
            </a>
          )}
          {recipe.ingredients.length > 0 && (
            <section className="card">
              <h2>{t('recipe.ingredients')}</h2>
              <ul className="ingredients">
                {recipe.ingredients.map((ingredient) => (
                  <li key={ingredient.id}>
                    <bdi>{ingredient.name}</bdi>
                    <div>
                      <Amount ingredient={ingredient} />
                      {items && <StockNote ingredient={ingredient} items={items} />}
                    </div>
                  </li>
                ))}
              </ul>
            </section>
          )}
          {recipe.steps.length > 0 && (
            <>
              <h2>{t('recipe.steps')}</h2>
              <ol className="steps">
                {recipe.steps.map((step) => (
                  <li className="card" key={step.id} dir="auto">
                    {step.instruction}
                  </li>
                ))}
              </ol>
            </>
          )}
          <Link to={`/recipes/${id}/edit`}>{t('recipe.edit')}</Link>
        </>
      )}
    </>
  )
}

function About({ recipe }: { recipe: RecipeDetails }) {
  const { t } = useSettings()
  const parts = [
    recipe.time_minutes && t('recipe.minutes', { number: String(recipe.time_minutes) }),
    recipe.servings && t('recipe.serves', { number: String(recipe.servings) }),
  ].filter(Boolean)
  return parts.length > 0 && <p className="muted">{parts.join(' · ')}</p>
}

const stockText = {
  missing: 'recipe.isMissing',
  short: 'recipe.isShort',
  check: 'recipe.isCheck',
} satisfies Record<string, TextKey>

/** Says so when the pantry doesn't have enough. */
function StockNote({ ingredient, items }: { ingredient: RecipeDetails['ingredients'][number]; items: Item[] }) {
  const { t } = useSettings()
  const stock = stockOf(ingredient, items)
  return stock !== 'enough' && <small className="error">{t(stockText[stock])}</small>
}

function Amount({ ingredient }: { ingredient: RecipeDetails['ingredients'][number] }) {
  const { t, locale } = useSettings()
  const { quantity, unit } = ingredient
  if (unit === 'to_taste' || quantity === null) return <span className="muted">{t('unit.to_taste')}</span>
  const number = (value: number) => value.toLocaleString(locale, { maximumFractionDigits: 3 })
  return (
    <span className="muted">
      {number(quantity)} {t(unitText(unit, quantity))}
      {unit === 'cup' && ` (${number(Math.round(quantity * ML_PER_CUP))} ${t('unit.ml')})`}
    </span>
  )
}

export function NewRecipe() {
  const { t } = useSettings()
  return (
    <>
      <BackLink to="/recipes" />
      <h1>{t('recipe.new')}</h1>
      <RecipeForm />
    </>
  )
}

export function EditRecipe() {
  const { t } = useSettings()
  const { id, recipe, message } = useRecipe()
  return (
    <>
      <BackLink to={`/recipes/${id}`} />
      <h1>{t('recipe.edit')}</h1>
      {message}
      {recipe && <EditForm key={recipe.id} loaded={recipe} />}
    </>
  )
}

function EditForm({ loaded }: { loaded: RecipeDetails }) {
  const { t } = useSettings()
  const navigate = useNavigate()
  // Keeps the first version, so that returning to the app doesn't change
  // fields the person is in the middle of editing.
  const [recipe] = useState(loaded)
  return (
    <>
      <RecipeForm recipe={recipe} />
      <ConfirmButton
        label="recipe.delete"
        question={t('recipe.deleteAsk', { name: recipe.title })}
        onConfirm={async () => {
          const failed = await deleteRecipe(recipe)
          if (!failed) await navigate('/recipes', { replace: true })
          return failed
        }}
      />
    </>
  )
}
