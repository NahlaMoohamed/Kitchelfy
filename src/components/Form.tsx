import { useId, useState, type ComponentProps, type ReactNode } from 'react'
import type { TextKey } from '../i18n/en.ts'
import { useSettings } from '../settings.tsx'

type FieldProps = ComponentProps<'input'> & { label: TextKey; hint?: TextKey }

export function Field({ label, hint, ...input }: FieldProps) {
  const { t } = useSettings()
  const id = useId()
  return (
    <div className="field">
      <label htmlFor={id}>{t(label)}</label>
      <input id={id} aria-describedby={hint && `${id}-hint`} {...input} />
      {hint && <small id={`${id}-hint`}>{t(hint)}</small>}
    </div>
  )
}

interface FormProps {
  submit: TextKey
  /** For a button that shouldn't stand out. */
  quiet?: boolean
  /** Returns the text to show when it fails. */
  onSubmit: (values: FormData) => Promise<TextKey | null>
  children?: ReactNode
}

export function Form({ submit, quiet, onSubmit, children }: FormProps) {
  const { t } = useSettings()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<TextKey | null>(null)
  return (
    <form
      onSubmit={async (event) => {
        event.preventDefault()
        if (busy) return
        setBusy(true)
        setError(null)
        try {
          setError(await onSubmit(new FormData(event.currentTarget)))
        } catch {
          setError('error.unknown')
        } finally {
          setBusy(false)
        }
      }}
    >
      {children}
      {error && (
        <p role="alert" className="error">
          {t(error)}
        </p>
      )}
      <button className={quiet ? 'secondary' : 'primary'} disabled={busy}>
        {t(submit)}
      </button>
    </form>
  )
}
