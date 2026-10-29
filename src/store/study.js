import { useMemo } from 'react'
import { create } from 'zustand'
import { persist, createJSONStorage } from 'zustand/middleware'
import AsyncStorage from '@react-native-async-storage/async-storage'
import { api } from '../services/api'
import { useGame } from './game'
import { studyLog } from '../logic/study'

// The trainer's sessions as the server recorded them (see logic/study.js for why this is the source).
// Kept on the phone too, so the numbers stay the same offline. `userId` ties the copy to one account.
export const useStudy = create(
  persist(() => ({ userId: null, sessions: null }), { name: 'pokefocus:study', storage: createJSONStorage(() => AsyncStorage) }),
)

let loading = null
export function refreshStudy(userId) {
  if (!userId) return Promise.resolve()
  loading ??= api
    .mySessions()
    .then(({ sessions }) => useStudy.setState({ userId, sessions }))
    .catch(() => {}) // offline: keep the last copy
    .finally(() => (loading = null))
  return loading
}

export const clearStudy = () => useStudy.setState({ userId: null, sessions: null })

const selectLog = (s) => s.log
const selectOutbox = (s) => s.outbox

// The study log for the signed-in trainer (`userId`), ready for data/analytics.js.
export function useStudyLog(userId) {
  const log = useGame(selectLog)
  const outbox = useGame(selectOutbox)
  const { userId: owner, sessions } = useStudy()
  const server = owner && owner === userId ? sessions : null
  return { log: useMemo(() => studyLog(log, server, outbox), [log, server, outbox]), fromServer: !!server }
}
