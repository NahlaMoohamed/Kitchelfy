import { createContext, use, useEffect, useLayoutEffect, useState, type ReactNode } from 'react'
import { Link } from 'react-router'
import { clock, loadTimers, ring, saveTimers, unlockSound, type Timer } from './lib/timer.ts'
import { useSession } from './session.tsx'
import { useSettings } from './settings.tsx'

const RING_SECONDS = 60

interface Timers {
  timers: Timer[]
  start: (timer: Timer) => void
  stop: (id: string) => void
}

const TimersContext = createContext<Timers | null>(null)

/** Cooking timers. They keep going on every screen, and after the app is reloaded. */
export function TimersProvider({ children }: { children: ReactNode }) {
  const { user } = useSession()
  const key = `timers-${user?.id}`
  const [timers, setTimers] = useState(() => loadTimers(key))
  useEffect(() => saveTimers(key, timers), [key, timers])
  return (
    <TimersContext
      value={{
        timers,
        start: (timer) => {
          // Phones only allow sound after a tap, and this is one.
          unlockSound()
          setTimers((old) => [...old.filter(({ id }) => id !== timer.id), timer])
        },
        stop: (id) => setTimers((old) => old.filter((timer) => timer.id !== id)),
      }}
    >
      {children}
    </TimersContext>
  )
}

export function useTimers(): Timers {
  const timers = use(TimersContext)
  if (!timers) throw new Error('useTimers needs TimersProvider')
  return timers
}

/** The running timers, at the top of every screen. Rings when one is done. */
export function TimerBar() {
  const { t } = useSettings()
  const { timers, stop } = useTimers()
  const [now, setNow] = useState(Date.now)
  const running = timers.length > 0

  // Before painting, so that a new timer never shows a wrong time first.
  useLayoutEffect(() => {
    if (!running) return
    const tick = () => {
      const time = Date.now()
      setNow(time)
      // Rings for a minute, then only the text stays.
      if (timers.some(({ endsAt }) => endsAt <= time && time < endsAt + RING_SECONDS * 1000)) ring()
    }
    tick()
    const interval = setInterval(tick, 1000)
    return () => clearInterval(interval)
  }, [running, timers])

  if (!running) return null
  return (
    <div className="timers">
      {timers.map((timer) => {
        const done = timer.endsAt <= now
        return (
          <div className="row" key={timer.id}>
            <Link to={timer.to}>
              <bdi>{timer.name}</bdi>
            </Link>
            {/* Only the end is read out by screen readers, not every second. */}
            <strong role={done ? 'alert' : undefined} dir={done ? undefined : 'ltr'}>
              {done ? t('cook.timeUp') : clock(timer.endsAt - now)}
            </strong>
            <button type="button" onClick={() => stop(timer.id)}>
              {t(done ? 'cook.ok' : 'cook.stopTimer')}
            </button>
          </div>
        )
      })}
    </div>
  )
}
