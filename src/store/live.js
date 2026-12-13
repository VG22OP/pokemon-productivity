import { AppState, Platform } from 'react-native'
import AsyncStorage from '@react-native-async-storage/async-storage'
import { api } from '../services/api'
import { useGame, onTimerAction, applyRemoteTimer, setFinishGate } from './game'
import { pull as pullSave, noticeSaveRev } from './cloudSave'
import { toServer, fromServer, betterClock, clockSample, shouldAdopt, pollDelay } from '../logic/live'

// The timer, shared live between the trainer's devices (phone and web). The rules are in logic/live.js; this file
// does the talking:
//  - every press on this device (start, pause, reset, switch) and this device finishing its own session is sent
//    straight away (PUT /live);
//  - while the app is on screen it checks for the other device's presses (GET /live?since=…), every few seconds,
//    and takes them over as a `remote` timer: shown and counted down here, but finished and rewarded by its owner;
//  - each check also learns the cloud save's revision, so progress, settings and tasks changed on another device
//    are fetched within one check while both stay open (store/cloudSave.js noticeSaveRev);
//  - right after launch or coming back to the foreground, this device may not finish a session until it has
//    checked (or a few seconds passed offline), so a phone waking up can't reward a session the web paused.
// A web tab keeps checking while hidden (the browser slows it down), so a session it owns still ends on time.

const META_KEY = 'pokefocus:live'
const GATE_MS = 4000 // the longest a session waits to finish after launch / foreground while the check runs
const SAVE_AFTER_MS = 5000 // the owner pushes its save ~3 s after a session ends; fetch it a little after that
const keepsRunningHidden = Platform.OS === 'web'

const newDeviceId = () => `${Platform.OS}-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 10)}`

// deviceId: this install · userId: whose live timer seenSeq belongs to · seenSeq: newest write this device knows ·
// pending: a press not yet sent (sent first on the next chance, so it is never replaced by an older write)
let meta = { deviceId: null, userId: null, seenSeq: 0, pending: false }
const loaded = AsyncStorage.getItem(META_KEY)
  .then((raw) => {
    if (raw) meta = { ...meta, ...JSON.parse(raw) }
  })
  .catch((error) => console.warn('PokeFocus: could not read live sync state', error))
  .then(() => {
    if (!meta.deviceId) saveMeta({ deviceId: newDeviceId() })
  })
function saveMeta(patch) {
  meta = { ...meta, ...patch }
  AsyncStorage.setItem(META_KEY, JSON.stringify(meta)).catch((error) => console.warn('PokeFocus: could not save live sync state', error))
}

let active = false // a signed-in trainer owns this device's timer
let foreground = AppState.currentState !== 'background'
let clock = null // { offset, rtt }: server time minus this device's time, from the best sample so far
let pollTimer = null
let saveTimer = null
let queue = Promise.resolve() // requests run one at a time, in order

// may finish a session: checked since launch / foreground, or the check had its chance
let checked = false
let gateDeadline = Date.now() + GATE_MS
setFinishGate(() => checked || Date.now() > gateDeadline)

const offset = () => clock?.offset ?? 0
async function timed(call) {
  const t0 = Date.now()
  const res = await call()
  if (Number.isFinite(res?.now)) clock = betterClock(clock, clockSample(t0, Date.now(), res.now))
  return res
}
const enqueue = (task) => (queue = queue.then(task, task))

// The server clock as best this device knows it, for counting down to times the server sent (friends' sessions).
export const serverNow = () => Date.now() + offset()
// Run another API call whose reply carries the server clock (`now`), so it sharpens the same offset.
export const withServerClock = timed

async function send() {
  if (!active || !meta.pending) return
  try {
    if (!clock) await timed(() => api.getLive(meta.seenSeq)) // learn the clock first so the end time is sent right
    const { seq } = await timed(() => api.putLive(toServer(useGame.getState().timer, offset()), meta.deviceId))
    saveMeta({ pending: false, seenSeq: Math.max(meta.seenSeq, seq) })
  } catch {
    // stays pending: sent before the next check, on the next press, or on the next foreground
  }
}

async function check() {
  if (!active) return
  try {
    if (meta.pending) await send()
    if (meta.pending) return // still offline: never take an older write over this device's unsent press
    const res = await timed(() => api.getLive(meta.seenSeq))
    noticeSaveRev(res.saveRev) // progress saved on another device: fetch it (older servers send none)
    if (!res.unchanged && res.live) {
      if (shouldAdopt(res.live, meta)) adopt(res.live)
      else if (res.live.seq > meta.seenSeq) saveMeta({ seenSeq: res.live.seq })
    }
  } catch {
    // offline: the gate's deadline lets this device carry on alone
  } finally {
    checked = true
  }
}

function adopt(live) {
  saveMeta({ seenSeq: live.seq })
  applyRemoteTimer(fromServer(live.state, offset(), live.state.running))
  // the other device acted, so its progress (a finished session's EXP, tasks) is on its way: fetch it shortly
  clearTimeout(saveTimer)
  saveTimer = setTimeout(pullSave, SAVE_AFTER_MS)
}

function schedule() {
  clearTimeout(pollTimer)
  const delay = pollDelay({ active, foreground, running: useGame.getState().timer.running })
  if (delay !== null) pollTimer = setTimeout(() => enqueue(check).then(schedule), delay)
}

onTimerAction(() => {
  saveMeta({ pending: true })
  enqueue(send).then(schedule)
})

AppState.addEventListener('change', (next) => {
  if (next === 'active') {
    foreground = true
    gateDeadline = Date.now() + GATE_MS
    enqueue(check).then(schedule)
  } else if (!keepsRunningHidden) {
    // a phone's JavaScript stops in the background: whatever it knows is stale by the time it is back
    foreground = false
    checked = false
    gateDeadline = Infinity
    clearTimeout(pollTimer)
  }
})

// Called once a signed-in profile is ready (store/account.js).
export async function startLive(userId) {
  await loaded
  if (meta.userId !== userId) saveMeta({ userId, seenSeq: 0, pending: false }) // another trainer's history means nothing here
  active = true
  enqueue(check).then(schedule)
}

// Before signing out.
export function stopLive() {
  active = false
  clearTimeout(pollTimer)
  clearTimeout(saveTimer)
}
