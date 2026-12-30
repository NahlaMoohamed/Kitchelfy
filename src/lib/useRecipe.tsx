import { useCallback } from 'react'
import { useParams } from 'react-router'
import { useSettings } from '../settings.tsx'
import { getRecipe } from './recipes.ts'
import { useList } from './useList.ts'

/** Loads the recipe in the address. "message" is what to show until it is there. */
export function useRecipe() {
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
