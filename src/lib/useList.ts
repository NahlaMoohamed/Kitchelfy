import type { PostgrestError } from '@supabase/supabase-js'
import { useCallback, useEffect, useState } from 'react'
import type { TextKey } from '../i18n/en.ts'
import { errorText } from './errors.ts'
import { useRefresh } from './refresh.ts'

type Result<T> = PromiseLike<{ data: T[] | null; error: PostgrestError | null }>

/**
 * Loads rows, and loads them again when the app is returned to. Pass a
 * function that doesn't change between renders. rows is undefined until loaded.
 */
export function useList<T>(query: () => Result<T>) {
  const [rows, setRows] = useState<T[]>()
  const [error, setError] = useState<TextKey | null>(null)

  const reload = useCallback(async () => {
    const { data, error: failed } = await query()
    setError(failed && errorText(failed))
    if (data) setRows(data)
  }, [query])

  useEffect(() => void reload(), [reload])
  useRefresh(reload)
  return { rows, error, reload }
}
