import { useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router'
import { BackLink } from '../components/BackLink.tsx'
import { ConfirmButton } from '../components/ConfirmButton.tsx'
import { FavoriteButton } from '../components/FavoriteButton.tsx'
import { RecipeContent, RecipeFacts } from '../components/RecipeContent.tsx'
import { RecipeForm } from '../components/RecipeForm.tsx'
import type { TextKey } from '../i18n/en.ts'
import { listItems } from '../lib/pantry.ts'
import { usePhotoLink } from '../lib/photos.ts'
import { deleteRecipe, type Recipe as RecipeDetails } from '../lib/recipes.ts'
import { useList } from '../lib/useList.ts'
import { useRecipe } from '../lib/useRecipe.tsx'
import { useSettings } from '../settings.tsx'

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
          <RecipeFacts recipe={recipe} />
          {recipe.steps.length > 0 && (
            <Link to={`/recipes/${id}/cook`} className="primary">
              {t('cook.start')}
            </Link>
          )}
          {recipe.ingredients.length > 0 && (
            <Link to={`/recipes/${id}/cooked`} className="secondary">
              {t('cooked.title')}
            </Link>
          )}
          {recipe.source_url && (
            <a className="secondary" href={recipe.source_url} target="_blank" rel="noreferrer">
              {t(`recipe.watch.${recipe.source_platform ?? 'other'}`)}
            </a>
          )}
          <RecipeContent recipe={recipe} items={items} />
          <Link to={`/recipes/${id}/edit`}>{t('recipe.edit')}</Link>
        </>
      )}
    </>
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
