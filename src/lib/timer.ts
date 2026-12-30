export interface Timer {
  id: string
  name: string
  /** The screen it was started on. */
  to: string
  /** In milliseconds, so a sleeping phone doesn't slow it down. */
  endsAt: number
}

/** Time left, as 9:05 or 1:09:05. */
export function clock(milliseconds: number): string {
  const seconds = Math.max(0, Math.ceil(milliseconds / 1000))
  const pad = (part: number) => String(part).padStart(2, '0')
  const [h, m, s] = [Math.floor(seconds / 3600), Math.floor(seconds / 60) % 60, seconds % 60]
  return h ? `${h}:${pad(m)}:${pad(s)}` : `${m}:${pad(s)}`
}

const DAY = 24 * 60 * 60 * 1000

export function loadTimers(key: string): Timer[] {
  try {
    const saved = JSON.parse(localStorage.getItem(key) ?? '[]') as Timer[]
    // Forgotten ones are dropped after a day.
    return saved.filter((timer) => timer.endsAt > Date.now() - DAY)
  } catch {
    return []
  }
}

export function saveTimers(key: string, timers: Timer[]): void {
  try {
    if (timers.length) localStorage.setItem(key, JSON.stringify(timers))
    else localStorage.removeItem(key)
  } catch {
    // Without storage, timers still work until the app is closed.
  }
}

let sound: AudioContext | undefined

export function unlockSound(): void {
  sound ??= new AudioContext()
  void sound.resume()
}

/** Two short beeps, and a buzz on phones that can. */
export function ring(): void {
  if ('vibrate' in navigator) navigator.vibrate(300)
  if (sound?.state !== 'running') return
  for (const delay of [0, 0.25]) {
    const tone = sound.createOscillator()
    const volume = sound.createGain()
    tone.frequency.value = 880
    volume.gain.value = 0.3
    tone.connect(volume).connect(sound.destination)
    tone.start(sound.currentTime + delay)
    tone.stop(sound.currentTime + delay + 0.15)
  }
}
