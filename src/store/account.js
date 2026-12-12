import { create } from 'zustand'
import { persist, createJSONStorage } from 'zustand/middleware'
import AsyncStorage from '@react-native-async-storage/async-storage'
import { AppState } from 'react-native'
import * as auth from '../services/auth'
import { api } from '../services/api'
import { useGame, takeOutbox, clearOutbox } from './game'
import { syncOnSignIn, syncOnSignOut } from './cloudSave'
import { startLive, stopLive } from './live'
import { refreshStudy, clearStudy } from './study'
import { getLine, levelFor, stageFor } from '../data/pokemon'

// Account lifecycle: loading → signedOut → (signed in) needsUsername → ready.
// The last signed-in user and profile are remembered so the app opens offline.
export const useAccount = create(
  persist(() => ({ status: 'loading', user: null, profile: null, incoming: 0 }), {
    name: 'pokefocus:account',
    storage: createJSONStorage(() => AsyncStorage),
    partialize: ({ user, profile }) => ({ user, profile }),
  }),
)
const set = useAccount.setState
const get = useAccount.getState

// The cloud save is restored before the app shows, so a new phone opens straight onto your partner.
async function loadProfile(user) {
  const { profile } = await api.me()
  if (profile) await syncOnSignIn(user.id)
  set({ user, profile, status: profile ? 'ready' : 'needsUsername' })
  if (profile) {
    lastTraining = undefined // a new sign-in: tell the server afresh
    startLive(user.id)
    syncAll()
  }
}

// On launch: ask Neon Auth who is signed in (session in the cookie jar). With no network,
// fall back to the remembered profile; the game itself works without the network.
export async function bootstrap() {
  if (!useAccount.persist.hasHydrated()) await new Promise((r) => useAccount.persist.onFinishHydration(r))
  try {
    const user = await auth.currentUser()
    if (!user) return set({ status: 'signedOut', user: null, profile: null })
    await loadProfile(user)
  } catch (error) {
    const { profile: cached, user: cachedUser } = get()
    if (error.code === 'NETWORK' || error.code === 'network') {
      if (cached && cachedUser) {
        syncOnSignIn(cachedUser.id) // works offline; pushes once back online
        startLive(cachedUser.id)
      }
      set({ status: cached ? 'ready' : 'signedOut' })
    } else set({ status: 'signedOut', user: null, profile: null })
  }
}

export async function signIn(email, password) {
  const user = await auth.signIn(email, password)
  await loadProfile(user)
}

export async function signUp(email, password) {
  const user = await auth.signUp(email, password)
  await loadProfile(user)
}

export const requestPasswordReset = (email) => auth.requestPasswordReset(email)

// Set the new password with the emailed code, then sign straight in with it.
export async function resetPassword(email, code, password) {
  await auth.resetPassword(email, code, password)
  await signIn(email, password)
}

export async function claimUsername(username) {
  const { profile } = await api.updateMe({ username, ...partnerPayload() })
  await syncOnSignIn(get().user.id)
  startLive(get().user.id)
  set({ profile, status: 'ready' })
  syncAll()
}

// Upload the latest progress first (needs the session), then sign out and clear this device.
export async function signOut() {
  await flushOutbox()
  stopLive()
  await syncOnSignOut()
  await pushTraining() // clearing this device's game stopped any session: friends stop seeing it before the session ends
  await auth.signOut()
  clearStudy()
  set({ status: 'signedOut', user: null, profile: null, incoming: 0 })
}

// ---- sync ----
// What other trainers see of you. avatarSpecies and frame: null means the default (your partner, the classic frame).
// Servers from before frames existed ignore `frame`, and their rows have none: the app shows the classic frame.
function partnerPayload() {
  const { partner, settings } = useGame.getState()
  if (!partner) return {}
  const line = getLine(partner.region, partner.index)
  const level = levelFor(partner.xp)
  const stage = stageFor(level, line)
  return {
    partnerSpecies: line.ids[stage],
    partnerName: line.names[stage],
    partnerLevel: level,
    avatarSpecies: settings.avatar ?? null,
    frame: settings.frame ?? null,
  }
}

let flushing = false
export async function flushOutbox() {
  if (flushing || get().status !== 'ready') return
  const pending = takeOutbox()
  if (!pending.length) return
  flushing = true
  try {
    const { done } = await api.uploadSessions(pending)
    clearOutbox(done)
    refreshStudy(get().user?.id) // the server's record now includes them
  } catch {
    // stays in the outbox; retried every 20 s while the app is open, and on the next session, launch or foreground
  } finally {
    flushing = false
  }
}

let lastPartner = ''
async function pushPartner() {
  if (get().status !== 'ready') return
  const payload = partnerPayload()
  const key = JSON.stringify(payload)
  if (!payload.partnerSpecies || key === lastPartner) return
  try {
    const { profile } = await api.updateMe(payload)
    lastPartner = key
    set({ profile })
  } catch {
    // retried on the next change or foreground
  }
}

// What friends see: "Training" while a focus session runs on this phone. Sent as the session's end time, so it
// lapses by itself if the phone goes quiet; pausing, resetting, finishing or a break clears it. Sends are queued
// so a quick pause-and-resume can't land out of order.
let lastTraining // the end time last sent (null: not training; undefined: nothing sent yet)
let trainingQueue = Promise.resolve()
function pushTraining() {
  trainingQueue = trainingQueue.then(async () => {
    if (get().status !== 'ready') return
    const { timer } = useGame.getState()
    if (timer.remote) return // the device that owns the session tells the server
    const until = timer.running && timer.mode === 'focus' && timer.endsAt > Date.now() ? timer.endsAt : null
    if (until === lastTraining) return
    try {
      await api.setTraining(until === null ? null : new Date(until).toISOString())
      lastTraining = until
    } catch {
      // retried on the next timer change or foreground
    }
  })
  return trainingQueue
}

// Pending friend requests drive the dot on the Ranks tab. Returns the full friends payload.
export async function refreshFriends() {
  if (get().status !== 'ready') return null
  try {
    const data = await api.friends()
    set({ incoming: data.incoming.length })
    return data
  } catch {
    return null
  }
}

function syncAll() {
  flushOutbox()
  refreshStudy(get().user?.id)
  pushPartner()
  pushTraining()
  refreshFriends()
}

// New sessions and profile changes (partner, picture, frame) sync as they happen; everything retries on foreground.
useGame.subscribe((s, prev) => {
  if (s.outbox.length > prev.outbox.length) flushOutbox()
  if (s.partner !== prev.partner || s.settings.avatar !== prev.settings.avatar || s.settings.frame !== prev.settings.frame) pushPartner()
  if (s.timer !== prev.timer) pushTraining()
})
AppState.addEventListener('change', (next) => next === 'active' && syncAll())

// Sessions studied offline wait in the outbox. Without a network listener, the app can't know the moment
// the connection returns, so while it is open and something is waiting it simply tries again every 20 s.
// The first upload that goes through puts them on the leaderboard (and Ranks reloads: see RanksScreen).
const RETRY_MS = 20000
setInterval(() => {
  if (AppState.currentState === 'active' && useGame.getState().outbox.length) flushOutbox()
}, RETRY_MS)
