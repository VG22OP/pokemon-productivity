import { useMemo } from 'react'
import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import AsyncStorage from '@react-native-async-storage/async-storage'
import { AppState } from 'react-native'
import {
  MODES, XP_TASK, XP_FOCUS, XP_QUEST, XP_PER_LEVEL, STREAK_BONUS_CAP, DAILY_GOAL, MASTER_LEVEL,
  getLine, levelFor, stageFor,
} from '../data/pokemon'
import { toast, triggerAttack, triggerLevelUp, pushMoment, closeChooser, resetUi } from './ui'
import { feedback } from '../services/feedback'
import { setSoundEnabled } from '../services/audio'

const KEY = 'pokefocus:v1'
const VERSION = 4
const LOG_CAP = 3000 // activity entries kept on device for analytics

const initial = () => ({
  partner: null, // { region, index, xp }
  companion: null, // species id of an unlocked Pokémon shown on the home screen instead of the partner (EXP still goes to the partner)
  mastered: [], // line keys raised to MASTER_LEVEL
  dex: {}, // { [speciesId]: true } forms registered
  tasks: [], // { id, title, done, rewarded }
  streak: { current: 0, best: 0, last: null },
  daily: { day: null, sessions: 0, claimed: false },
  settings: { sound: true },
  timer: { mode: 'focus', running: false, endsAt: 0, left: MODES.focus.minutes * 60000 },
  log: [], // { t, kind: 'focus' | 'quit' | 'task', minutes? } — source for the profile analytics
  outbox: [], // finished focus sessions waiting to be uploaded to the leaderboard
})

// ---- migration from older saves (raw state objects written before Zustand) ----
function migrate(saved) {
  const base = initial()
  if (!saved) return base
  if (saved.partner) {
    return {
      ...base,
      partner: saved.partner,
      companion: saved.companion ?? null,
      mastered: saved.mastered ?? [],
      dex: saved.dex ?? {},
      tasks: (saved.tasks ?? []).map(({ id, title, done, rewarded }) => ({ id, title, done, rewarded })),
      streak: saved.streak ?? base.streak,
      daily: saved.daily ?? base.daily,
      settings: { ...base.settings, ...saved.settings },
      timer: MODES[saved.timer?.mode] ? { ...base.timer, ...saved.timer } : base.timer,
      log: saved.log ?? [],
      outbox: saved.outbox ?? [],
    }
  }
  if (saved.starter) {
    const line = getLine(saved.starter.region, saved.starter.index)
    const stage = line ? stageFor(levelFor(saved.xp ?? 0), line) : 0
    base.partner = { region: saved.starter.region, index: saved.starter.index, xp: saved.xp ?? 0 }
    line?.ids.slice(0, stage + 1).forEach((id) => (base.dex[id] = true))
    base.tasks = saved.tasks ?? []
    base.streak = saved.streak ?? base.streak
  }
  return base
}

// AsyncStorage adapter that also understands the pre-Zustand save format under the same key.
// Writes are coalesced: one tap can change the store several times (task, log, EXP, streak),
// and serialising the whole save each time made the UI stutter. Only the latest value is
// written, at most every 400ms, and immediately when the app goes to the background.
let pendingWrite = null
let writeTimer = null
function flushWrite() {
  clearTimeout(writeTimer)
  writeTimer = null
  if (!pendingWrite) return
  const { name, value } = pendingWrite
  pendingWrite = null
  AsyncStorage.setItem(name, JSON.stringify(value)).catch((error) => console.warn('PokeFocus: could not save progress', error))
}

const storage = {
  async getItem(name) {
    const raw = await AsyncStorage.getItem(name)
    if (!raw) return null
    const parsed = JSON.parse(raw)
    if (parsed && 'state' in parsed && 'version' in parsed) return parsed
    return { state: migrate(parsed), version: VERSION }
  },
  setItem(name, value) {
    pendingWrite = { name, value }
    if (!writeTimer) writeTimer = setTimeout(flushWrite, 400)
  },
  removeItem: (name) => AsyncStorage.removeItem(name),
}

AppState.addEventListener('change', (next) => next !== 'active' && flushWrite())

export const useGame = create(
  persist(initial, {
    name: KEY,
    version: VERSION,
    storage,
    migrate: (persisted) => migrate(persisted),
  }),
)

const get = useGame.getState
const set = useGame.setState

export const useGameState = () => useGame()

// ---- days ----
const dayKey = (d = new Date()) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
const yesterdayKey = () => dayKey(new Date(Date.now() - 86400000))
const isStreakAlive = (s) => s.last === dayKey() || s.last === yesterdayKey()

// ---- derived ----
export function useDerived() {
  const s = useGame()
  return useMemo(() => {
    const line = s.partner ? getLine(s.partner.region, s.partner.index) : null
    const xp = s.partner?.xp ?? 0
    const level = levelFor(xp)
    const today = s.daily.day === dayKey()
    return {
      line,
      level,
      stage: line ? stageFor(level, line) : 0,
      xpIntoLevel: xp % XP_PER_LEVEL,
      isMastered: level >= MASTER_LEVEL,
      streakDays: isStreakAlive(s.streak) ? s.streak.current : 0,
      dailySessions: today ? s.daily.sessions : 0,
      questClaimed: today && s.daily.claimed,
      dexCount: Object.keys(s.dex).length,
    }
  }, [s])
}

// Resolves once the saved state has been read from disk.
export async function hydrate() {
  if (!useGame.persist.hasHydrated()) {
    await new Promise((resolve) => {
      const unsub = useGame.persist.onFinishHydration(() => {
        unsub()
        resolve()
      })
    })
  }
  setSoundEnabled(get().settings.sound)
  checkTimer() // a session that finished while the app was closed still counts
}

// ---- activity log ----
function logEvent(kind, extra) {
  set({ log: [...get().log, { t: Date.now(), kind, ...extra }].slice(-LOG_CAP) })
}

const uuid = () =>
  'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (ch) => {
    const r = (Math.random() * 16) | 0
    return (ch === 'x' ? r : (r & 0x3) | 0x8).toString(16)
  })

export const takeOutbox = () => get().outbox
export const clearOutbox = (ids) => set({ outbox: get().outbox.filter((s) => !ids.includes(s.id)) })

// ---- streak / daily ----
function recordActivity() {
  const s = get().streak
  if (s.last === dayKey()) return
  const current = s.last === yesterdayKey() ? s.current + 1 : 1
  set({ streak: { current, best: Math.max(s.best, current), last: dayKey() } })
}

const todayDaily = () => {
  const d = get().daily
  return d.day === dayKey() ? d : { day: dayKey(), sessions: 0, claimed: false }
}

// ---- rewards ----
function awardXp(amount, { text, evolveDelay = 0, soundDelay = 0 } = {}) {
  const { partner, dex, mastered } = get()
  if (!partner) return
  const line = getLine(partner.region, partner.index)
  const levelBefore = levelFor(partner.xp)
  const stageBefore = stageFor(levelBefore, line)
  const xp = partner.xp + amount
  const levelAfter = levelFor(xp)
  const stageAfter = stageFor(levelAfter, line)

  set({ partner: { ...partner, xp } })
  recordActivity()
  toast(text ?? `+${amount} EXP`)

  if (levelAfter > levelBefore) {
    triggerLevelUp()
    toast(`${line.names[stageBefore]} grew to Lv${levelAfter}`)
    if (stageAfter === stageBefore) setTimeout(feedback.levelUp, soundDelay)
  }
  if (stageAfter > stageBefore) {
    set({ dex: { ...dex, [line.ids[stageAfter]]: true } })
    pushMoment({ kind: 'evolve', from: stageBefore, to: stageAfter }, evolveDelay)
  }
  if (levelBefore < MASTER_LEVEL && levelAfter >= MASTER_LEVEL && !mastered.includes(line.key)) {
    set({ mastered: [...mastered, line.key] })
    pushMoment({ kind: 'mastered' }, evolveDelay)
  }
}

// ---- partner ----
export function choosePartner(region, index) {
  const line = getLine(region, index)
  set({ partner: { region, index, xp: 0 }, dex: { ...get().dex, [line.ids[0]]: true } })
  closeChooser()
}

// Session companion: any registered (unlocked) Pokémon, or null for the partner.
export function setCompanion(id) {
  if (id !== null && !get().dex[id]) return
  set({ companion: id })
}

// Wipe everything and return to the partner chooser.
export function resetAll() {
  resetUi()
  set(initial())
}

// Game state only (used when the local game belongs to a different account, or on sign-out).
export const resetGame = () => set(initial())

export function setSound(on) {
  setSoundEnabled(on)
  set({ settings: { ...get().settings, sound: on } })
}

// ---- tasks ----
export function addTask(title) {
  const text = title.trim()
  if (!text) return
  set({ tasks: [{ id: uuid(), title: text, done: false, rewarded: false }, ...get().tasks] })
}

export function toggleTask(id) {
  const task = get().tasks.find((t) => t.id === id)
  if (!task) return
  const done = !task.done
  const reward = done && !task.rewarded // EXP once per task, so un-checking cannot be farmed
  set({ tasks: get().tasks.map((t) => (t.id === id ? { ...t, done, rewarded: t.rewarded || reward } : t)) })
  // The check mark renders first; the reward bookkeeping runs on the next tick so the tap feels instant.
  if (reward) {
    setTimeout(() => {
      logEvent('task')
      awardXp(XP_TASK, { soundDelay: 250 })
    }, 0)
  }
}

export const removeTask = (id) => set({ tasks: get().tasks.filter((t) => t.id !== id) })

// ---- timer ----
const totalMs = (mode) => MODES[mode].minutes * 60000

export function startTimer() {
  const t = get().timer
  set({ timer: { ...t, running: true, endsAt: Date.now() + t.left } })
}

export function pauseTimer() {
  const t = get().timer
  set({ timer: { ...t, running: false, left: Math.max(0, t.endsAt - Date.now()) } })
}

// Resetting a focus session that had started counts as giving up (used for completion rate).
export function resetTimer() {
  const t = get().timer
  const left = t.running ? t.endsAt - Date.now() : t.left
  if (t.mode === 'focus' && left < totalMs('focus') - 60000) logEvent('quit')
  set({ timer: { ...t, running: false, left: totalMs(t.mode) } })
}

export function setMode(mode) {
  if (get().timer.running) return
  set({ timer: { mode, running: false, endsAt: 0, left: totalMs(mode) } })
}

function finishTimer() {
  const { mode, endsAt } = get().timer
  set({ timer: { mode, running: false, endsAt: 0, left: totalMs(mode) } })
  if (mode !== 'focus') {
    feedback.quest()
    toast('Break over. Back to it')
    return
  }

  const minutes = MODES.focus.minutes
  logEvent('focus', { minutes })
  set({ outbox: [...get().outbox, { id: uuid(), endedAt: new Date(endsAt).toISOString(), minutes }] })
  recordActivity()
  const streak = get().streak.current
  const bonus = streak >= 2 ? Math.min(streak, STREAK_BONUS_CAP) : 0
  triggerAttack()
  feedback.victory()
  awardXp(XP_FOCUS + bonus, { text: bonus ? `+${XP_FOCUS} EXP · streak +${bonus}` : `+${XP_FOCUS} EXP`, evolveDelay: 2800, soundDelay: 900 })

  const daily = todayDaily()
  const sessions = daily.sessions + 1
  const completesQuest = sessions >= DAILY_GOAL && !daily.claimed
  set({ daily: { ...daily, sessions, claimed: daily.claimed || completesQuest } })
  if (completesQuest) {
    setTimeout(() => {
      feedback.quest()
      awardXp(XP_QUEST, { text: `Daily goal +${XP_QUEST} EXP`, evolveDelay: 2000 })
    }, 1400)
  }
}

function checkTimer() {
  const t = get().timer
  if (t.running && Date.now() >= t.endsAt) finishTimer()
}

setInterval(checkTimer, 500)
AppState.addEventListener('change', (next) => next === 'active' && checkTimer())
