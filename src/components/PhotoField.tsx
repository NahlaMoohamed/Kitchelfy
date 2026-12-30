import { useEffect, useState } from 'react'
import type { TextKey } from '../i18n/en.ts'
import { shrinkPhoto, usePhotoLink } from '../lib/photos.ts'
import { useSettings } from '../settings.tsx'

/** A new photo, the path of the saved one, or null for none. */
export type Photo = Blob | string | null

export function PhotoField({ photo, onChange }: { photo: Photo; onChange: (photo: Photo) => void }) {
  const { t } = useSettings()
  const [error, setError] = useState<TextKey | null>(null)
  const [busy, setBusy] = useState(false)
  const savedLink = usePhotoLink(typeof photo === 'string' ? photo : null)
  const [preview, setPreview] = useState<string | null>(null)
  useEffect(() => {
    if (!(photo instanceof Blob)) return
    const address = URL.createObjectURL(photo)
    setPreview(address)
    return () => {
      URL.revokeObjectURL(address)
      setPreview(null)
    }
  }, [photo])
  const shown = preview ?? savedLink

  return (
    <div className="field">
      <label className="photo-box">
        {shown && <img src={shown} alt="" />}
        <span>{t(busy ? 'common.loading' : photo ? 'recipe.changePhoto' : 'recipe.addPhoto')}</span>
        <input
          type="file"
          accept="image/*"
          onChange={async (event) => {
            const input = event.target
            const file = input.files?.[0]
            if (!file) return
            setBusy(true)
            const small = await shrinkPhoto(file)
            setBusy(false)
            // Lets the same file be chosen again.
            input.value = ''
            setError(small ? null : 'recipe.badPhoto')
            if (small) onChange(small)
          }}
        />
      </label>
      {error && (
        <p role="alert" className="error">
          {t(error)}
        </p>
      )}
      {photo && (
        <button type="button" className="plain" onClick={() => onChange(null)}>
          {t('recipe.removePhoto')}
        </button>
      )}
    </div>
  )
}
