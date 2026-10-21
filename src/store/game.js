import { useMemo, useSyncExternalStore } from 'react'
import AsyncStorage from '@react-native-async-storage/async-storage'
import { AppState } from 'react-native'
import {
  MODES, SUBJECTS, BADGES, XP_TASK, XP_FOCUS, XP_QUEST, XP_PER_LEVEL, STREAK_BONUS_CAP, DAILY_GOAL,
  MASTER_LEVEL, getLine, levelFor, stageFor,
} from '../data/pokemon'
import { toast, triggerAttack, triggerLevelUp, pushMoment, closeChooser } from './ui'
import { feedback } from '../services/feedback'
import { setSoundEnabled } from '../services/audio'

const KEY = 'pokefocus:v1'
const VERSION = 2

const emptySubjects = () => Object.fromEntries(SUBJECTS.map((s) => [s.key, 0]))

const initial = () => ({
  version: VERSION,
  partner: null, // { region, index, xp }
  mastered: [], // line keys raised to MASTER_LEVEL
  dex: {}, // { [speciesId]: true } forms registered
  tasks: [], // { id, title, subject, done, rewarded }
  streak: { current: 0, best: 0, last: null },
  stats: { sessions: 0, focusMinutes: 0, tasksDone: 0, quests: 0, totalExp: 0, bySubject: emptySubjects() },
  daily: { day: null, sessions: 0, claimed: false },
  badges: {}, // { [badgeKey]: ISO date earned }
  settings: { sound: true },
  timer: { mode: 'focus', subject: 'physics', running: false, endsAt: 0, left: MODES.focus.minutes * 60000 },
})

let state = initial()
const listeners = new Set()
let persistTimer

function set(patch) {
  state = { ...state, ...patch }
  listeners.forEach((l) => l())
  clearTimeout(persistTimer)
  persistTimer = setTimeout(persist, 300)
}

async function persist() {
  try {
    await AsyncStorage.setItem(KEY, JSON.stringify(state))
  } catch (error) {
    console.warn('PokeFocus: could not save progress', error)
  }
}

const subscribe = (l) => {
  listeners.add(l)
  return () => listeners.delete(l)
}

export const useGameState = () => useSyncExternalStore(subscribe, () => state)

// ---- days ----
const dayKey = (d = new Date()) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
const yesterdayKey = () => dayKey(new Date(Date.now() - 86400000))
const isStreakAlive = (s) => s.last === dayKey() || s.last === yesterdayKey()

// ---- derived ----
export function useDerived() {
  const s = useGameState()
  return useMemo(() => {
    const line = s.partner ? getLine(s.partner.region, s.partner.index) : null
    const xp = s.partner?.xp ?? 0
    const level = levelFor(xp)
    const today = s.daily.day === dayKey()
    return {
      line,
      level,
      stage: stageFor(level),
      xpIntoLevel: xp % XP_PER_LEVEL,
      isMastered: level >= MASTER_LEVEL,
      streakDays: isStreakAlive(s.streak) ? s.streak.current : 0,
      dailySessions: today ? s.daily.sessions : 0,
      questClaimed: today && s.daily.claimed,
      dexCount: Object.keys(s.dex).length,
    }
  }, [s])
}

// ---- loading / migration ----
function migrate(saved) {
  if (saved.version === VERSION) {
    const base = initial()
    return { ...base, ...saved, stats: { ...base.stats, ...saved.stats }, timer: { ...base.timer, ...saved.timer } }
  }
  // v1: single starter with top-level xp
  const next = initial()
  if (saved.starter) {
    next.partner = { region: saved.starter.region, index: saved.starter.index, xp: saved.xp ?? 0 }
    const line = getLine(saved.starter.region, saved.starter.index)
    const stage = stageFor(levelFor(saved.xp ?? 0))
    line?.ids.slice(0, stage + 1).forEach((id) => (next.dex[id] = true))
  }
  next.tasks = (saved.tasks ?? []).map((t) => ({ subject: null, ...t }))
  next.streak = saved.streak ?? next.streak
  next.stats.sessions = saved.sessions ?? 0
  next.stats.focusMinutes = saved.focusMinutes ?? 0
  next.stats.tasksDone = next.tasks.filter((t) => t.rewarded).length
  next.stats.totalExp = saved.xp ?? 0
  return next
}

export async function hydrate() {
  try {
    const saved = JSON.parse(await AsyncStorage.getItem(KEY))
    if (saved) state = migrate(saved)
    if (!MODES[state.timer.mode]) state.timer = initial().timer
  } catch (error) {
    console.warn('PokeFocus: could not read saved progress, starting fresh', error)
  }
  setSoundEnabled(state.settings.sound)
  listeners.forEach((l) => l())
  checkTimer() // a session that finished while the app was closed still counts
}

// ---- streak / daily ----
function recordActivity() {
  const s = state.streak
  if (s.last === dayKey()) return
  const current = s.last === yesterdayKey() ? s.current + 1 : 1
  set({ streak: { current, best: Math.max(s.best, current), last: dayKey() } })
}

const todayDaily = () => (state.daily.day === dayKey() ? state.daily : { day: dayKey(), sessions: 0, claimed: false })

// ---- rewards ----
function awardXp(amount, { text, evolveDelay = 0, soundDelay = 0 } = {}) {
  if (!state.partner) return
  const line = getLine(state.partner.region, state.partner.index)
  const levelBefore = levelFor(state.partner.xp)
  const stageBefore = stageFor(levelBefore)
  const xp = state.partner.xp + amount
  const levelAfter = levelFor(xp)
  const stageAfter = stageFor(levelAfter)

  set({ partner: { ...state.partner, xp }, stats: { ...state.stats, totalExp: state.stats.totalExp + amount } })
  recordActivity()
  toast(text ?? `+${amount} EXP`)

  if (levelAfter > levelBefore) {
    triggerLevelUp()
    toast(`${line.names[stageBefore]} grew to Lv${levelAfter}`)
    if (stageAfter === stageBefore) setTimeout(feedback.levelUp, soundDelay)
  }
  if (stageAfter > stageBefore) {
    set({ dex: { ...state.dex, [line.ids[stageAfter]]: true } })
    pushMoment({ kind: 'evolve', from: stageBefore, to: stageAfter }, evolveDelay)
  }
  if (levelBefore < MASTER_LEVEL && levelAfter >= MASTER_LEVEL && !state.mastered.includes(line.key)) {
    set({ mastered: [...state.mastered, line.key] })
    pushMoment({ kind: 'mastered' }, evolveDelay)
  }
  checkBadges()
}

function checkBadges() {
  const earned = BADGES.filter((b) => !state.badges[b.key] && b.test(state) >= 1)
  if (!earned.length) return
  const badges = { ...state.badges }
  earned.forEach((b) => (badges[b.key] = new Date().toISOString()))
  set({ badges })
  earned.forEach((b) => pushMoment({ kind: 'badge', key: b.key }, 2800))
}

// ---- partner ----
export function choosePartner(region, index) {
  const line = getLine(region, index)
  set({ partner: { region, index, xp: 0 }, dex: { ...state.dex, [line.ids[0]]: true } })
  closeChooser()
}

export const resetAll = () => set(initial())

export function setSound(on) {
  setSoundEnabled(on)
  set({ settings: { ...state.settings, sound: on } })
}

// ---- tasks ----
export function addTask(title, subject = null) {
  const text = title.trim()
  if (!text) return
  set({ tasks: [{ id: `${Date.now()}-${Math.random()}`, title: text, subject, done: false, rewarded: false }, ...state.tasks] })
}

export function toggleTask(id) {
  const task = state.tasks.find((t) => t.id === id)
  if (!task) return
  const done = !task.done
  const reward = done && !task.rewarded // EXP once per task, so un-checking cannot be farmed
  set({ tasks: state.tasks.map((t) => (t.id === id ? { ...t, done, rewarded: t.rewarded || reward } : t)) })
  if (reward) {
    set({ stats: { ...state.stats, tasksDone: state.stats.tasksDone + 1 } })
    awardXp(XP_TASK, { soundDelay: 250 })
  }
}

export const removeTask = (id) => set({ tasks: state.tasks.filter((t) => t.id !== id) })

// ---- timer ----
const totalMs = (mode) => MODES[mode].minutes * 60000

export function startTimer() {
  const t = state.timer
  set({ timer: { ...t, running: true, endsAt: Date.now() + t.left } })
}

export function pauseTimer() {
  const t = state.timer
  set({ timer: { ...t, running: false, left: Math.max(0, t.endsAt - Date.now()) } })
}

export const resetTimer = () => set({ timer: { ...state.timer, running: false, left: totalMs(state.timer.mode) } })

export function setMode(mode) {
  if (state.timer.running) return
  set({ timer: { ...state.timer, mode, running: false, endsAt: 0, left: totalMs(mode) } })
}

export function setSubject(subject) {
  if (state.timer.running) return
  set({ timer: { ...state.timer, subject } })
}

function finishTimer() {
  const { mode, subject } = state.timer
  set({ timer: { ...state.timer, running: false, endsAt: 0, left: totalMs(mode) } })
  if (mode !== 'focus') {
    feedback.quest()
    toast('Break over. Back to it')
    return
  }

  const minutes = MODES.focus.minutes
  const s = state.stats
  set({
    stats: { ...s, sessions: s.sessions + 1, focusMinutes: s.focusMinutes + minutes, bySubject: { ...s.bySubject, [subject]: (s.bySubject[subject] ?? 0) + minutes } },
  })
  recordActivity()
  const bonus = state.streak.current >= 2 ? Math.min(state.streak.current, STREAK_BONUS_CAP) : 0

  triggerAttack()
  feedback.victory()
  awardXp(XP_FOCUS + bonus, { text: bonus ? `+${XP_FOCUS} EXP · streak +${bonus}` : `+${XP_FOCUS} EXP`, evolveDelay: 2800, soundDelay: 900 })

  const daily = todayDaily()
  const sessions = daily.sessions + 1
  const completesQuest = sessions >= DAILY_GOAL && !daily.claimed
  set({ daily: { ...daily, sessions, claimed: daily.claimed || completesQuest } })
  if (completesQuest) {
    set({ stats: { ...state.stats, quests: state.stats.quests + 1 } })
    setTimeout(() => {
      feedback.quest()
      awardXp(XP_QUEST, { text: `Daily quest +${XP_QUEST} EXP`, evolveDelay: 2000 })
    }, 1400)
  }
}

function checkTimer() {
  if (state.timer.running && Date.now() >= state.timer.endsAt) finishTimer()
}

setInterval(checkTimer, 500)
AppState.addEventListener('change', (next) => next === 'active' && checkTimer())
