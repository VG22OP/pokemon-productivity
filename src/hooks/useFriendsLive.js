import { useEffect, useState } from 'react'
import { AppState } from 'react-native'
import { api } from '../services/api'
import { serverNow, withServerClock } from '../store/live'
import { FRIENDS_LIVE_POLL_MS, liveByName } from '../logic/friendLive'

// Which friends are in a session right now, as { [lower-case username]: { mode, endsAt } } (logic/friendLive.js).
// Polls GET /friends/live while `enabled` and the app is in the foreground; stops otherwise. A failed poll keeps
// the last answer: every status carries its own end time, so it lapses on screen by itself.
export function useFriendsLive(enabled) {
  const [byName, setByName] = useState({})
  const [foreground, setForeground] = useState(AppState.currentState !== 'background')

  useEffect(() => {
    const sub = AppState.addEventListener('change', (next) => setForeground(next !== 'background'))
    return () => sub.remove()
  }, [])

  useEffect(() => {
    if (!enabled || !foreground) return
    let alive = true
    let timer = null
    const poll = async () => {
      try {
        const res = await withServerClock(api.friendsLive)
        if (alive) setByName(liveByName(res.friends))
      } catch (error) {
        console.warn('PokeFocus: could not load friends’ live sessions', error?.message ?? error)
      }
      if (alive) timer = setTimeout(poll, FRIENDS_LIVE_POLL_MS)
    }
    poll()
    return () => {
      alive = false
      clearTimeout(timer)
    }
  }, [enabled, foreground])

  return byName
}

// The server clock, re-read once a second. One shared interval for every countdown on screen, so a board full of
// training friends ticks together and costs one timer.
const listeners = new Set()
let ticker = null
function subscribe(fn) {
  listeners.add(fn)
  if (!ticker) ticker = setInterval(() => listeners.forEach((l) => l()), 1000)
  return () => {
    listeners.delete(fn)
    if (!listeners.size) {
      clearInterval(ticker)
      ticker = null
    }
  }
}

// Whether a friend's session is still running, for layout around its badge. Re-renders once, when it ends, rather
// than every second.
export function useIsLive(live) {
  const endsAt = live?.endsAt ?? 0
  const [, setEnded] = useState(0)
  useEffect(() => {
    const left = endsAt - serverNow()
    if (left <= 0) return
    const timer = setTimeout(() => setEnded((n) => n + 1), left + 50)
    return () => clearTimeout(timer)
  }, [endsAt])
  return endsAt > serverNow()
}

export function useServerNow() {
  const [now, setNow] = useState(serverNow)
  useEffect(() => subscribe(() => setNow(serverNow())), [])
  return now
}
