import { create } from 'zustand'
import { persist, createJSONStorage } from 'zustand/middleware'
import AsyncStorage from '@react-native-async-storage/async-storage'
import { AppState } from 'react-native'
import * as auth from '../services/auth'
import { api } from '../services/api'
import { useGame, takeOutbox, clearOutbox } from './game'
import { syncOnSignIn, syncOnSignOut } from './cloudSave'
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
  if (profile) syncAll()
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
      if (cached && cachedUser) syncOnSignIn(cachedUser.id) // works offline; pushes once back online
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

export async function claimUsername(username) {
  const { profile } = await api.updateMe({ username, ...partnerPayload() })
  await syncOnSignIn(get().user.id)
  set({ profile, status: 'ready' })
  syncAll()
}

// Upload the latest progress first (needs the session), then sign out and clear this device.
export async function signOut() {
  await flushOutbox()
  await syncOnSignOut()
  await auth.signOut()
  set({ status: 'signedOut', user: null, profile: null, incoming: 0 })
}

// ---- sync ----
function partnerPayload() {
  const { partner } = useGame.getState()
  if (!partner) return {}
  const line = getLine(partner.region, partner.index)
  const level = levelFor(partner.xp)
  const stage = stageFor(level, line)
  return { partnerSpecies: line.ids[stage], partnerName: line.names[stage], partnerLevel: level, avatarSpecies: useGame.getState().settings.avatar ?? null }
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
  } catch {
    // stays in the outbox; retried on the next session, launch or foreground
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
  pushPartner()
  refreshFriends()
}

// New sessions and partner changes sync as they happen; everything retries on foreground.
useGame.subscribe((s, prev) => {
  if (s.outbox.length > prev.outbox.length) flushOutbox()
  if (s.partner !== prev.partner || s.settings.avatar !== prev.settings.avatar) pushPartner()
})
AppState.addEventListener('change', (next) => next === 'active' && syncAll())
