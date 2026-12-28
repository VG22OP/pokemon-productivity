import { useEffect, useState } from 'react'
import { AppState } from 'react-native'
import { msToNextTick } from '../logic/timer'

// The time now, for a countdown that ends at `endsAt`. While it runs, the screen is refreshed exactly
// when the shown second changes (logic/timer.js msToNextTick) rather than polled: the digits flip in step
// with the real clock, once a second, and coming back to the app catches up at once. Nothing runs while
// the timer is stopped. The remaining time itself is always `endsAt - now`, so it can never drift.
export function useCountdown(running, endsAt) {
  const [now, setNow] = useState(Date.now)
  useEffect(() => {
    if (!running) return
    let id = null
    const tick = () => {
      clearTimeout(id)
      const t = Date.now()
      setNow(t)
      const wait = msToNextTick(endsAt - t)
      id = wait === null ? null : setTimeout(tick, wait)
    }
    tick()
    const sub = AppState.addEventListener('change', (state) => state === 'active' && tick())
    return () => {
      clearTimeout(id)
      sub.remove()
    }
  }, [running, endsAt])
  return now
}

// ms left in a timer (store/game.js `timer`). Call it in the smallest component that shows the time: whatever calls
// it re-renders every second.
export function useRemaining(timer) {
  const now = useCountdown(timer.running, timer.endsAt)
  return timer.running ? Math.max(0, timer.endsAt - now) : timer.left
}
