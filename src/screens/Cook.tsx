import { useEffect } from 'react'
import { useSearchParams } from 'react-router'
import { BackLink } from '../components/BackLink.tsx'
import { Ingredients } from '../components/Ingredients.tsx'
import { ItemList } from '../components/ItemList.tsx'
import { listItems } from '../lib/pantry.ts'
import type { Recipe } from '../lib/recipes.ts'
import { itemsFor } from '../lib/suggest.ts'
import { useList } from '../lib/useList.ts'
import { useRecipe } from '../lib/useRecipe.tsx'
import { useSettings } from '../settings.tsx'
import { useTimers } from '../timers.tsx'

/** Keeps the screen on while cooking, on devices that allow it. */
function useScreenOn() {
  useEffect(() => {
    let lock: WakeLockSentinel | undefined
    let left = false
    const hold = async () => {
      if (!('wakeLock' in navigator) || document.visibilityState !== 'visible') return
      try {
        lock = await navigator.wakeLock.request('screen')
        if (left) void lock.release()
      } catch {
        // For example in battery saver. The screen then turns off as usual.
      }
    }
    void hold()
    // The device takes it back whenever the app is left.
    document.addEventListener('visibilitychange', hold)
    return () => {
      left = true
      document.removeEventListener('visibilitychange', hold)
      void lock?.release()
    }
  }, [])
}

/** Shows a recipe one step at a time. */
export function Cook() {
  const { t } = useSettings()
  const { id, recipe, message } = useRecipe()
  // Kept in the address, so a reload stays on the same step.
  const [params, setParams] = useSearchParams()
  useScreenOn()

  const count = recipe?.steps.length ?? 0
  // One more than the last step is the "done" screen.
  const number = Math.min(Math.max(1, Math.floor(Number(params.get('step'))) || 1), count + 1)
  const go = (step: number) => {
    setParams({ step: String(step) }, { replace: true })
    scrollTo(0, 0)
  }

  return (
    <>
      <BackLink to={`/recipes/${id}`} />
      {message}
      {recipe && (
        <>
          <p className="muted">
            <bdi>{recipe.title}</bdi>
          </p>
          {number <= count ? <Step recipe={recipe} number={number} /> : <Done recipe={recipe} />}
          <div className="pair cook-buttons">
            <button type="button" className="secondary" disabled={number === 1} onClick={() => go(number - 1)}>
              {t('cook.previous')}
            </button>
            {number <= count && (
              <button type="button" className="primary" onClick={() => go(number + 1)}>
                {t(number === count ? 'cook.finish' : 'cook.next')}
              </button>
            )}
          </div>
        </>
      )}
    </>
  )
}

function Step({ recipe, number }: { recipe: Recipe; number: number }) {
  const { t, locale } = useSettings()
  const { start } = useTimers()
  const step = recipe.steps[number - 1]!
  const seconds = step.timer_seconds
  const to = `/recipes/${recipe.id}/cook?step=${number}`
  return (
    <>
      <div aria-live="polite" className="cook-step">
        <h1>{t('cook.stepOf', { number: String(number), count: String(recipe.steps.length) })}</h1>
        <p dir="auto">{step.instruction}</p>
      </div>
      {seconds && (
        <button
          type="button"
          className="secondary"
          onClick={() =>
            start({
              id: to,
              name: `${recipe.title} · ${number}`,
              to,
              endsAt: Date.now() + seconds * 1000,
            })
          }
        >
          {t('cook.startTimer', {
            number: (seconds / 60).toLocaleString(locale, { maximumFractionDigits: 1 }),
          })}
        </button>
      )}
      {recipe.ingredients.length > 0 && (
        <details className="card">
          <summary>{t('recipe.ingredients')}</summary>
          <Ingredients ingredients={recipe.ingredients} />
        </details>
      )}
    </>
  )
}

/** The end: offers to mark what was used up, but changes nothing by itself. */
function Done({ recipe }: { recipe: Recipe }) {
  const { t } = useSettings()
  const { rows: items, reload } = useList(listItems)
  const used = items && itemsFor(recipe.ingredients, items)
  return (
    <>
      <h1>{t('cook.done')}</h1>
      {used && (
        <>
          {used.length > 0 && <p>{t('cook.usedUp')}</p>}
          <ItemList items={used} reload={reload} />
        </>
      )}
    </>
  )
}
