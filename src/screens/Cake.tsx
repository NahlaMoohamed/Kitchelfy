import { useState } from 'react'
import { Navigate, useNavigate, useParams } from 'react-router'
import { BackLink } from '../components/BackLink.tsx'
import { RecipeContent, RecipeFacts } from '../components/RecipeContent.tsx'
import { useHousehold } from '../household.tsx'
import type { TextKey } from '../i18n/en.ts'
import { builtInCakes } from '../lib/cakes.ts'
import { listItems } from '../lib/pantry.ts'
import { saveRecipe } from '../lib/recipes.ts'
import { useList } from '../lib/useList.ts'
import { useSettings } from '../settings.tsx'

/** A cake recipe that comes with the app. Saving it makes it the household's own. */
export function Cake() {
  const { t, language } = useSettings()
  const household = useHousehold()
  const navigate = useNavigate()
  const { id } = useParams()
  const { rows: items } = useList(listItems)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<TextKey | null>(null)
  const cake = builtInCakes(language).find((one) => one.id === id)
  if (!cake) return <Navigate to="/" replace />

  async function save() {
    if (!cake) return
    setBusy(true)
    const saved = await saveRecipe(household.id, null, {
      p_title: cake.title,
      p_time_minutes: cake.time_minutes,
      p_servings: cake.servings,
      p_source_url: null,
      p_source_platform: null,
      p_is_cake: true,
      p_ingredients: cake.ingredients.map(({ name, quantity, unit }) => ({ name, quantity, unit })),
      p_steps: cake.steps.map(({ instruction, timer_seconds }) => ({ instruction, timer_seconds })),
    })
    setBusy(false)
    if ('failed' in saved) setError(saved.failed)
    else await navigate(`/recipes/${saved.id}`, { replace: true, state: { back: '/' } })
  }

  return (
    <>
      <BackLink to="/" />
      <h1>{cake.title}</h1>
      <RecipeFacts recipe={cake} />
      {error && (
        <p role="alert" className="error">
          {t(error)}
        </p>
      )}
      <button type="button" className="primary" disabled={busy} onClick={save}>
        {t('cake.save')}
      </button>
      <p className="muted">{t('cake.saveHint')}</p>
      <RecipeContent recipe={cake} items={items} />
    </>
  )
}
