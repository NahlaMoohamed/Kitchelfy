import { useEffect } from 'react'

/** Runs again whenever the app is opened, returned to, or back online. */
export function useRefresh(refresh: () => unknown) {
  useEffect(() => {
    const whenVisible = () => {
      if (document.visibilityState === 'visible') refresh()
    }
    document.addEventListener('visibilitychange', whenVisible)
    addEventListener('online', whenVisible)
    return () => {
      document.removeEventListener('visibilitychange', whenVisible)
      removeEventListener('online', whenVisible)
    }
  }, [refresh])
}
