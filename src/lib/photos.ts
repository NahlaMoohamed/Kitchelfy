import { useEffect, useState } from 'react'
import type { TextKey } from '../i18n/en.ts'
import { errorText } from './errors.ts'
import { db } from './supabase.ts'

const LONGEST_SIDE = 1600
const LINK_SECONDS = 60 * 60

const store = () => db().storage.from('recipe-photos')

/**
 * Makes a photo small enough to send. Drawing it again also leaves out the
 * place and time that phones hide inside photos. Returns null when the file
 * isn't a picture this device can open.
 */
export async function shrinkPhoto(file: File): Promise<Blob | null> {
  const address = URL.createObjectURL(file)
  try {
    const image = new Image()
    image.src = address
    await image.decode()
    const scale = Math.min(1, LONGEST_SIDE / Math.max(image.naturalWidth, image.naturalHeight))
    const canvas = document.createElement('canvas')
    canvas.width = Math.max(1, Math.round(image.naturalWidth * scale))
    canvas.height = Math.max(1, Math.round(image.naturalHeight * scale))
    const context = canvas.getContext('2d')
    if (!context) return null
    // JPEG has no see-through parts; without this they would turn black.
    context.fillStyle = '#fff'
    context.fillRect(0, 0, canvas.width, canvas.height)
    context.drawImage(image, 0, 0, canvas.width, canvas.height)
    return await new Promise((done) => canvas.toBlob(done, 'image/jpeg', 0.8))
  } catch {
    return null
  } finally {
    URL.revokeObjectURL(address)
  }
}

export async function uploadPhoto(householdId: string, photo: Blob): Promise<{ path: string } | { failed: TextKey }> {
  const path = `${householdId}/${crypto.randomUUID()}.jpg`
  const { error } = await store().upload(path, photo, { contentType: 'image/jpeg' })
  return error ? { failed: errorText(error) } : { path }
}

/** Removes a photo that no recipe uses any more. If it fails, only an unused private file is left. */
export async function removePhoto(path: string): Promise<void> {
  await store().remove([path])
}

/**
 * Removes every photo of a household that is about to be deleted. This must
 * come first: afterwards nobody has access to the files.
 */
export async function removeAllPhotos(householdId: string): Promise<TextKey | null> {
  for (;;) {
    const { data, error } = await store().list(householdId, { limit: 100 })
    if (error) return errorText(error)
    if (data.length === 0) return null
    const { data: removed, error: failed } = await store().remove(data.map((file) => `${householdId}/${file.name}`))
    if (failed) return errorText(failed)
    if (removed.length === 0) return 'error.unknown'
  }
}

/** A temporary link that shows the private photo, or null while there is none. */
export function usePhotoLink(path: string | null | undefined): string | null {
  const [link, setLink] = useState<{ path: string; url: string } | null>(null)
  useEffect(() => {
    if (!path) return
    let current = true
    void store()
      .createSignedUrl(path, LINK_SECONDS)
      .then(({ data }) => {
        if (current && data) setLink({ path, url: data.signedUrl })
      })
    return () => {
      current = false
    }
  }, [path])
  return link && link.path === path ? link.url : null
}
