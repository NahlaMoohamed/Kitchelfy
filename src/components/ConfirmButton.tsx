import { useRef, useState } from 'react'
import type { TextKey } from '../i18n/en.ts'
import { useSettings } from '../settings.tsx'

interface Props {
  label: TextKey
  question: string
  className?: string
  /** Runs when the question opens, for example to check that it is up to date. */
  onOpen?: () => unknown
  /** Returns the text to show when it fails. Leave out when it is not possible, to only explain why. */
  onConfirm?: () => Promise<TextKey | null>
}

export function ConfirmButton({ label, question, className = 'plain', onOpen, onConfirm }: Props) {
  const { t } = useSettings()
  const dialog = useRef<HTMLDialogElement>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<TextKey | null>(null)
  return (
    <>
      <button
        type="button"
        className={className}
        onClick={async () => {
          setError(null)
          setBusy(true)
          dialog.current?.showModal()
          await onOpen?.()
          setBusy(false)
        }}
      >
        {t(label)}
      </button>
      <dialog ref={dialog} aria-label={t(label)}>
        <h2>{t(label)}</h2>
        <p>{question}</p>
        {error && (
          <p role="alert" className="error">
            {t(error)}
          </p>
        )}
        {onConfirm && (
          <button
            type="button"
            className="primary"
            disabled={busy}
            onClick={async () => {
              setBusy(true)
              const failed = await onConfirm()
              setBusy(false)
              setError(failed)
              if (!failed) dialog.current?.close()
            }}
          >
            {t(label)}
          </button>
        )}
        <button type="button" className="secondary" onClick={() => dialog.current?.close()}>
          {t('common.cancel')}
        </button>
      </dialog>
    </>
  )
}
