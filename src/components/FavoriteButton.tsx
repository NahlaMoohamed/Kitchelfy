import { useState } from 'react'
import { useHousehold } from '../household.tsx'
import type { TextKey } from '../i18n/en.ts'
import { setFavorite } from '../lib/recipes.ts'
import { useSession } from '../session.tsx'
import { useSettings } from '../settings.tsx'

interface Props {
  recipe: { id: string; title: string; favorites: unknown[] }
  reload: () => Promise<void>
  onError: (error: TextKey | null) => void
}

/** The heart. Favorites are personal: nobody else in the household sees them. */
export function FavoriteButton({ recipe, reload, onError }: Props) {
  const { t } = useSettings()
  const { user } = useSession()
  const household = useHousehold()
  const [busy, setBusy] = useState(false)
  const favorite = recipe.favorites.length > 0
  return (
    <button
      type="button"
      className="icon heart"
      aria-label={t('recipe.favorite', { name: recipe.title })}
      aria-pressed={favorite}
      disabled={busy || !user}
      onClick={async () => {
        if (!user) return
        setBusy(true)
        const failed = await setFavorite(household.id, user.id, recipe.id, !favorite)
        onError(failed)
        if (!failed) await reload()
        setBusy(false)
      }}
    >
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d="M12 20s-7.5-4.6-7.5-10A4.3 4.3 0 0 1 12 7.3a4.3 4.3 0 0 1 7.5 2.7c0 5.4-7.5 10-7.5 10Z" />
      </svg>
    </button>
  )
}
