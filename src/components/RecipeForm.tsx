import { useRef, useState } from 'react'
import { useNavigate } from 'react-router'
import { useHousehold } from '../household.tsx'
import type { TextKey } from '../i18n/en.ts'
import { listProducts } from '../lib/pantry.ts'
import {
  minutesOf,
  RECIPE_UNITS,
  readRecipe,
  savePhoto,
  saveRecipe,
  type IngredientInput,
  type Recipe,
  type RecipeUnit,
  type StepInput,
} from '../lib/recipes.ts'
import { useList } from '../lib/useList.ts'
import { useSettings } from '../settings.tsx'
import { Field, Form } from './Form.tsx'
import { PhotoField, type Photo } from './PhotoField.tsx'

// Rows need a key that stays with them when they move.
let lastKey = 0
const keyed = <T,>(row: T) => ({ ...row, key: ++lastKey })
const emptyIngredient: IngredientInput = { name: '', quantity: '', unit: 'g' }
const emptyStep: StepInput = { instruction: '', minutes: '' }

/** A list of rows that can be changed, added, removed and moved. */
function useRows<T extends object>(first: T[]) {
  const [rows, setRows] = useState(() => first.map(keyed))
  return {
    rows,
    add: (row: T) => setRows((old) => [...old, keyed(row)]),
    change: (key: number, changes: Partial<T>) =>
      setRows((old) => old.map((row) => (row.key === key ? { ...row, ...changes } : row))),
    remove: (key: number) => setRows((old) => old.filter((row) => row.key !== key)),
    /** Swaps the row with the one before it. */
    moveUp: (index: number) =>
      setRows((old) => [...old.slice(0, index - 1), ...old.slice(index - 1, index + 1).reverse(), ...old.slice(index + 1)]),
  }
}

/** The form for a recipe: empty for a new one, or filled in from "recipe". */
export function RecipeForm({ recipe }: { recipe?: Recipe }) {
  const { t } = useSettings()
  const household = useHousehold()
  const navigate = useNavigate()
  const { rows: products } = useList(listProducts)
  const [photo, setPhoto] = useState<Photo>(recipe?.photo_path ?? null)
  // Kept after the first save, so trying again after a failed photo doesn't add the recipe twice.
  const savedId = useRef(recipe?.id ?? null)
  const ingredients = useRows<IngredientInput>(
    recipe?.ingredients.map(({ name, quantity, unit }) => ({ name, quantity: String(quantity ?? ''), unit })) ?? [
      emptyIngredient,
      emptyIngredient,
      emptyIngredient,
    ],
  )
  const steps = useRows<StepInput>(
    recipe?.steps.map(({ instruction, timer_seconds }) => ({
      instruction,
      minutes: timer_seconds ? String(minutesOf(timer_seconds)) : '',
    })) ?? [emptyStep, emptyStep],
  )

  async function save(values: FormData): Promise<TextKey | null> {
    const read = readRecipe(values, ingredients.rows, steps.rows)
    if (typeof read === 'string') return read
    const saved = await saveRecipe(household.id, savedId.current, read)
    if ('failed' in saved) return saved.failed
    savedId.current = saved.id
    const oldPhoto = recipe?.photo_path ?? null
    // Text means the photo that was already saved.
    if (typeof photo !== 'string' && photo !== oldPhoto) {
      const failed = await savePhoto(household.id, saved.id, oldPhoto, photo)
      if (failed) return failed
    }
    await navigate(`/recipes/${saved.id}`, { replace: true })
    return null
  }

  return (
    <Form submit="recipe.save" onSubmit={save}>
      <PhotoField photo={photo} onChange={setPhoto} />
      <Field
        label="recipe.name"
        name="title"
        maxLength={200}
        pattern=".*\S.*"
        autoComplete="off"
        defaultValue={recipe?.title}
        required
      />
      <div className="pair">
        <Field label="recipe.time" name="time" inputMode="numeric" autoComplete="off" defaultValue={recipe?.time_minutes ?? ''} />
        <Field label="recipe.servings" name="servings" inputMode="numeric" autoComplete="off" defaultValue={recipe?.servings ?? ''} />
      </div>
      <Field label="recipe.link" name="link" inputMode="url" dir="ltr" autoComplete="off" defaultValue={recipe?.source_url ?? ''} />
      <label className="check">
        <input type="checkbox" name="cake" defaultChecked={recipe?.is_cake} />
        {t('recipe.isCake')}
      </label>

      <h2>{t('recipe.ingredients')}</h2>
      <datalist id="products">
        {products?.map((product) => (
          <option key={product.name} value={product.name} />
        ))}
      </datalist>
      {ingredients.rows.map((row, index) => {
        const number = String(index + 1)
        return (
          <div className="card field entry" role="group" aria-label={t('recipe.ingredientNo', { number })} key={row.key}>
            <div className="row">
              <input
                aria-label={t('recipe.ingredient')}
                placeholder={t('recipe.ingredient')}
                list="products"
                maxLength={120}
                autoComplete="off"
                value={row.name}
                onChange={(event) => ingredients.change(row.key, { name: event.target.value })}
              />
              <RowButton
                label={t('recipe.removeIngredient', { number })}
                icon="M6 6l12 12M18 6 6 18"
                onClick={() => ingredients.remove(row.key)}
              />
            </div>
            <div className="pair">
              <input
                aria-label={t('item.quantity')}
                placeholder={t('item.quantity')}
                inputMode="decimal"
                autoComplete="off"
                disabled={row.unit === 'to_taste'}
                value={row.unit === 'to_taste' ? '' : row.quantity}
                onChange={(event) => ingredients.change(row.key, { quantity: event.target.value })}
              />
              <select
                aria-label={t('item.unit')}
                value={row.unit}
                onChange={(event) => ingredients.change(row.key, { unit: event.target.value as RecipeUnit })}
              >
                {RECIPE_UNITS.map((unit) => (
                  <option key={unit} value={unit}>
                    {t(`unit.${unit}`)}
                  </option>
                ))}
              </select>
            </div>
          </div>
        )
      })}
      <button type="button" className="plain" onClick={() => ingredients.add(emptyIngredient)}>
        {t('recipe.addIngredient')}
      </button>

      <h2>{t('recipe.steps')}</h2>
      {steps.rows.map((row, index) => {
        const number = String(index + 1)
        return (
          <div className="card field entry" key={row.key}>
            <textarea
              aria-label={t('recipe.stepNo', { number })}
              placeholder={t('recipe.stepNo', { number })}
              rows={2}
              maxLength={4000}
              value={row.instruction}
              onChange={(event) => steps.change(row.key, { instruction: event.target.value })}
            />
            <div className="row">
              <input
                className="minutes"
                aria-label={t('recipe.timerFor', { number })}
                placeholder={t('recipe.timer')}
                inputMode="decimal"
                autoComplete="off"
                value={row.minutes}
                onChange={(event) => steps.change(row.key, { minutes: event.target.value })}
              />
              <div className="icons">
                <RowButton
                  label={t('recipe.moveUp', { number })}
                  icon="M12 19V5m-6 6 6-6 6 6"
                  disabled={index === 0}
                  onClick={() => steps.moveUp(index)}
                />
                <RowButton
                  label={t('recipe.moveDown', { number })}
                  icon="M12 5v14m-6-6 6 6 6-6"
                  disabled={index === steps.rows.length - 1}
                  onClick={() => steps.moveUp(index + 1)}
                />
                <RowButton
                  label={t('recipe.removeStep', { number })}
                  icon="M6 6l12 12M18 6 6 18"
                  onClick={() => steps.remove(row.key)}
                />
              </div>
            </div>
          </div>
        )
      })}
      <button type="button" className="plain" onClick={() => steps.add(emptyStep)}>
        {t('recipe.addStep')}
      </button>
    </Form>
  )
}

interface RowButtonProps {
  label: string
  icon: string
  disabled?: boolean
  onClick: () => void
}

function RowButton({ label, icon, disabled, onClick }: RowButtonProps) {
  return (
    <button type="button" className="icon" aria-label={label} disabled={disabled} onClick={onClick}>
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d={icon} />
      </svg>
    </button>
  )
}
