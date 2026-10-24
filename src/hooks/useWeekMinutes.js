import { useEffect, useState } from 'react'
import { api } from '../services/api'
import { useAccount } from '../store/account'
import { useGame } from '../store/game'

const selectOutbox = (s) => s.outbox.length
const selectStatus = (s) => s.status

// This week's focus minutes for the league. The leaderboard's number is the one the server counted
// from validated sessions (week = Monday 00:00 UTC, as on the Ranks tab), so when it is available it
// is used and the profile and leaderboard always agree. Offline, or before the first answer, the
// minutes recorded on this phone stand in (`fromServer` tells which).
export function useWeekMinutes(localMinutes) {
  const status = useAccount(selectStatus)
  const waiting = useGame(selectOutbox) // refetch once pending sessions have been uploaded
  const [server, setServer] = useState(null)

  useEffect(() => {
    if (status !== 'ready') return
    let live = true
    api
      .leaderboard({ signedIn: true, scope: 'global', limit: 1 })
      .then((r) => live && setServer(r.me?.minutes ?? 0))
      .catch(() => {}) // keep the last answer
    return () => {
      live = false
    }
  }, [status, waiting])

  return server === null ? { minutes: localMinutes, fromServer: false } : { minutes: server, fromServer: true }
}
