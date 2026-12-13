import { create } from 'zustand'
import { persist, createJSONStorage } from 'zustand/middleware'
import AsyncStorage from '@react-native-async-storage/async-storage'
import { AppState } from 'react-native'
import { api } from '../services/api'
import { useGame, resetGame } from './game'
import { intent } from './intent'
import { isTestMode, testModeReady } from '../dev/testMode'
import { SYNC_KEYS, adoptFromCloud, mergeConflict, pokemonResetFrom, wipeFrom, newerSaveRev } from '../logic/save'
import { clearStudy, refreshStudy } from './study'

// Cloud save: the whole game (minus the device-local timer and upload queue) lives on the
// trainer's account. Pushed a few seconds after progress and when the app is backgrounded;
// pulled on sign-in. The server's `rev` stops a stale phone from overwriting newer progress;
// if two devices both changed, their saves are merged (logic/save.js mergeConflict), so progress is never lost.
//
// Safety rules (see also server/src/routes/save.ts):
//  - Every push names the revision it is based on; the server refuses (409) a write built on an older one,
//    and this device then adopts the newer save unless its own has more progress.
//  - A save with no partner never replaces one that has a partner, unless the trainer pressed
//    "Reset app" (`intent.reset`).
//  - Fields a save predates are filled with defaults on this device; they are never sent as "erase".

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

let applying = false
function adopt(save) {
  applying = true
  useGame.setState(adoptFromCloud(save.data))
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
  await testModeReady
  if (isTestMode()) return // DEV test mode: test progress must never reach the account
  if (pushing) return pushing
  pushing = (async () => {
    try {
      const { rev } = await api.putSave(snapshot(), meta().rev, intent.reset)
      intent.reset = false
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

// Check whether another device saved since we last synced (tab or app comes back to the foreground). Quiet on failure.
let pulling = null
export function pull() {
  if (!active || pushing) return Promise.resolve()
  if (!pulling) {
    pulling = (async () => {
      try {
        const { save } = await api.getSave()
        if (save && save.rev !== meta().rev) await reconcile(save)
      } catch {
        // offline: the next foreground, check or push tries again
      } finally {
        pulling = null
      }
    })()
  }
  return pulling
}

// The live timer's regular check (store/live.js) reports the cloud save's revision: when another device saved
// since this one last synced, fetch it now, so two devices left open side by side stay in step within seconds.
// A push in flight answers for itself (a 409 brings the newer save), so it is left to finish.
export function noticeSaveRev(rev) {
  if (active && !pushing && newerSaveRev(rev, meta().rev)) pull()
}

// Server has something newer than our base revision.
async function reconcile(server) {
  if (!server) {
    setMeta({ rev: null }) // the cloud save is gone: re-create it from this device
    return push()
  }
  // a deliberate full wipe in the cloud replaces everything on this device, local changes included
  const wipe = wipeFrom(useGame.getState(), server.data)
  if (wipe) {
    applying = true
    useGame.setState(wipe)
    applying = false
    setMeta({ rev: server.rev, dirty: false })
    clearStudy() // the cached server sessions are from before the wipe
    refreshStudy(meta().ownerId)
    return
  }
  // a deliberate Pokémon reset in the cloud always wins for the Pokémon fields, whatever the progress score:
  // this device keeps its own history and pushes it on top of the reset
  const reset = pokemonResetFrom(useGame.getState(), server.data)
  if (reset) {
    if (!meta().dirty) return adopt(server)
    applying = true
    useGame.setState(reset)
    applying = false
    setMeta({ rev: server.rev, dirty: true })
    return push()
  }
  if (!meta().dirty) return adopt(server)
  // both sides changed: combine them (nothing either earned is lost), then write the result over the newer revision
  applying = true
  useGame.setState(mergeConflict(snapshot(), server.data))
  applying = false
  setMeta({ rev: server.rev, dirty: true })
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
AppState.addEventListener('change', (next) => (next === 'active' ? pull() : push()))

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
    // offline: keep playing locally. A later push carries the last synced revision (or none), so if the
    // cloud has moved on the server answers 409 and reconcile() adopts the newer save instead of overwriting it.
    return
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
