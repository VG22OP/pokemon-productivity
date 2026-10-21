import { create } from 'zustand'
import { persist, createJSONStorage } from 'zustand/middleware'
import AsyncStorage from '@react-native-async-storage/async-storage'
import { AppState } from 'react-native'
import { api } from '../services/api'
import { useGame, resetGame } from './game'

// Cloud save: the whole game (minus the device-local timer and upload queue) lives on the
// trainer's account. Pushed a few seconds after progress and when the app is backgrounded;
// pulled on sign-in. The server's `rev` stops a stale phone from overwriting newer progress;
// if two phones both changed, the save with more progress wins, so a level is never lost.

const SYNC_KEYS = ['partner', 'companion', 'mastered', 'dex', 'tasks', 'streak', 'daily', 'settings', 'log']
const PUSH_DELAY = 3000

// ownerId: whose game is on this device · rev: last revision synced · dirty: local changes not yet pushed
const useMeta = create(
  persist(() => ({ ownerId: null, rev: null, dirty: false }), {
    name: 'pokefocus:cloud',
    storage: createJSONStorage(() => AsyncStorage),
  }),
)
const meta = useMeta.getState
const setMeta = useMeta.setState

const snapshot = () => {
  const s = useGame.getState()
  return Object.fromEntries(SYNC_KEYS.map((k) => [k, s[k]]))
}

// Rough "how far along" measure, used only to settle a two-device conflict.
const progress = (d) =>
  (d?.partner?.xp ?? 0) + (d?.mastered?.length ?? 0) * 1000 + Object.keys(d?.dex ?? {}).length * 20 + (d?.log?.length ?? 0) * 0.1

let applying = false
function adopt(save) {
  applying = true
  useGame.setState(Object.fromEntries(SYNC_KEYS.filter((k) => k in save.data).map((k) => [k, save.data[k]])))
  applying = false
  setMeta({ rev: save.rev, dirty: false })
}

let active = false // true while a signed-in account owns this device's game
let timer = null
let pushing = null

async function push() {
  clearTimeout(timer)
  timer = null
  if (!active || !meta().dirty) return
  if (pushing) return pushing
  pushing = (async () => {
    try {
      const { rev } = await api.putSave(snapshot(), meta().rev)
      setMeta({ rev, dirty: false })
    } catch (e) {
      if (e.status === 409) await reconcile(e.data?.save ?? null)
      // network errors: stay dirty, retried on the next change or foreground
    } finally {
      pushing = null
    }
  })()
  return pushing
}

// Server has something newer than our base revision.
async function reconcile(server) {
  if (!server) {
    setMeta({ rev: null }) // the cloud save is gone: re-create it from this device
    return push()
  }
  if (!meta().dirty || progress(server.data) > progress(snapshot())) {
    adopt(server)
    return
  }
  setMeta({ rev: server.rev }) // ours has more progress: write it over the newer revision
  return push()
}

const schedule = () => {
  if (!timer) timer = setTimeout(push, PUSH_DELAY)
}

useGame.subscribe((s, prev) => {
  // loading the save from disk is not new progress
  if (applying || !useGame.persist.hasHydrated()) return
  if (SYNC_KEYS.some((k) => s[k] !== prev[k])) {
    setMeta({ dirty: true })
    if (active) schedule()
  }
})
AppState.addEventListener('change', (next) => next !== 'active' && push())

const hydrated = (store) => (store.persist.hasHydrated() ? Promise.resolve() : new Promise((r) => store.persist.onFinishHydration(r)))
// both the sync bookkeeping and the game itself must be loaded from disk before comparing with the cloud
const waitHydrated = () => Promise.all([hydrated(useMeta), hydrated(useGame)])

// Called once a signed-in profile is ready.
export async function syncOnSignIn(userId) {
  await waitHydrated()
  const { ownerId } = meta()
  if (ownerId && ownerId !== userId) {
    resetGame() // this device's game belongs to another trainer: never mix accounts
    setMeta({ ownerId: userId, rev: null, dirty: false })
  } else if (!ownerId) {
    // first sync on this device: whatever was played here counts as this trainer's progress
    setMeta({ ownerId: userId, rev: null, dirty: !!useGame.getState().partner })
  }
  active = true

  let server = null
  try {
    server = (await api.getSave()).save
  } catch {
    return // offline: keep playing locally, it syncs on the next foreground
  }
  if (!server) return push()
  if (server.rev !== meta().rev) return reconcile(server)
  return push()
}

// Before signing out: upload the latest progress, then clear this device's copy.
export async function syncOnSignOut() {
  await push().catch(() => {})
  active = false
  resetGame()
  setMeta({ ownerId: null, rev: null, dirty: false })
}
