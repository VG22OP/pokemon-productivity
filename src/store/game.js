import { useMemo } from 'react'
import { create } from 'zustand'
import { useShallow } from 'zustand/react/shallow'
import { persist } from 'zustand/middleware'
import AsyncStorage from '@react-native-async-storage/async-storage'
import { AppState } from 'react-native'
import {
  XP_QUEST, questXp, XP_PER_LEVEL, MASTER_LEVEL, MODE_LIMITS, clampModeMinutes, clampDailyGoal, clampLongBreakEvery, getLine, levelFor, stageFor,
} from '../data/pokemon'
import { dayKey, DAY_MS } from '../data/time'
import { streakFrom, minutesInWeek } from '../data/analytics'
import { leagueUp } from '../data/leagues'
import { initialGame, normalizeGame, totalMsFor, LOG_CAP } from '../logic/save'
import { remoteExpired } from '../logic/live'
import { switchMode, toggledRepeat, repeatedRun } from '../logic/timer'
import { frameUnlocked } from '../logic/achievements'
import { goalFor, advance, switchPartner, newStartersLeft, addTaskTo, toggleTaskIn, countSession, sessionReward } from '../logic/rules'
import { toast, triggerAttack, triggerLevelUp, triggerReact, holdXp, pushMoment, closeChooser, resetUi, showEnding } from './ui'
import { intent } from './intent'
import { taskXp, taskLimit } from '../dev/testMode'
import { feedback } from '../services/feedback'
import { ringAlarm } from '../services/alarm'
import { completionIsStale } from '../logic/alerts'
import { playDailyGoalMusic } from '../services/celebration'
import { setSoundEnabled } from '../services/audio'

const KEY = 'pokefocus:v1'
const VERSION = 5

// Focus-completion timeline (ms after the timer ends). The session, its EXP and the daily count are
// recorded at t=0 and never depend on these: they only decide when the screen shows each beat.
//   0  the Pokémon reacts   REACT_MS→ it attacks   REVEAL_MS → EXP, level-up and evolution are shown
const ATTACK_AT = 700
const REVEAL_AT = 2400
const AUTO_BREAK_AT = 3600 // after the attack, EXP and any level-up have shown

const initial = initialGame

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
    const modern = parsed && 'state' in parsed && 'version' in parsed
    // Same version: still fill in defaults for any setting added since this save was written (normalizeGame
    // only adds what is missing and is safe to repeat), so a new option never shows up empty or as NaN.
    if (modern && parsed.version === VERSION) return { ...parsed, state: normalizeGame(parsed.state) }
    // About to migrate an older save: keep the original next to it until a later version removes it.
    // Written once per version, so reopening the app never overwrites the first copy.
    const backup = `${name}:backup-v${modern ? parsed.version : 'legacy'}`
    try {
      if (!(await AsyncStorage.getItem(backup))) await AsyncStorage.setItem(backup, raw)
    } catch (error) {
      console.warn('PokeFocus: could not keep a backup of the old save', error)
    }
    return { state: normalizeGame(modern ? parsed.state : parsed), version: VERSION }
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
    migrate: (persisted) => normalizeGame(persisted),
  }),
)

const get = useGame.getState
const set = useGame.setState

export const useGameState = () => useGame()

// ---- days ----
// Days are Indian Standard Time, whatever the phone's timezone (data/time.js).
// today's daily record (a fresh one if the saved one is from another day)
const todayDaily = () => {
  const d = useGame.getState().daily
  return d.day === dayKey() ? d : { day: dayKey(), sessions: 0, claimed: false }
}
const yesterdayKey = () => dayKey(Date.now() - DAY_MS)

// ---- derived ----
// Subscribes only to the five fields it reads, so a new log entry, a task tick or a timer change
// does not re-render every screen that shows the partner.
export function useDerived() {
  const s = useGame(useShallow((g) => ({ partner: g.partner, roster: g.roster, mastered: g.mastered, daily: g.daily, dailyGoal: g.settings.dailyGoal, log: g.log, dex: g.dex })))
  return useMemo(() => {
    const line = s.partner ? getLine(s.partner.region, s.partner.index) : null
    const xp = s.partner?.xp ?? 0
    const level = levelFor(xp)
    const today = s.daily.day === dayKey()
    return {
      line,
      xp,
      level,
      stage: line ? stageFor(level, line) : 0,
      xpIntoLevel: xp % XP_PER_LEVEL,
      isMastered: level >= MASTER_LEVEL,
      canMoveOn: !!s.partner && newStartersLeft(s) > 0, // a new starter is waiting to be chosen (logic/rules.js)
      streakDays: streakFrom(s.log).current, // from the study log, like the profile (data/analytics.js)
      dailySessions: today ? s.daily.sessions : 0,
      // the goal the day is judged by (locked once the day started), and tomorrow's if the setting changed since
      dailyGoal: goalFor(s.daily, dayKey(), s.dailyGoal),
      nextDailyGoal: s.dailyGoal,
      dailyMinutes: today ? s.daily.minutes ?? 0 : 0,
      questReward: today && s.daily.claimed ? s.daily.reward ?? XP_QUEST : questXp(today ? s.daily.minutes ?? 0 : 0),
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

const later = (ms, fn) => (ms > 0 ? setTimeout(fn, ms) : fn())

// ---- rewards ----
// EXP, registration and mastery are written to the store immediately (and so saved and synced).
// `revealDelay` only postpones what the trainer sees and hears: the EXP bar, the toast, the
// level-up and the evolution. If an animation never plays, the reward is still there.
export function awardXp(amount, { text, evolveDelay = 0, soundDelay = 0, revealDelay = 0 } = {}) {
  const { partner } = get()
  if (!partner) return
  const r = advance(partner, amount)
  set({ partner: { ...partner, xp: r.xp } })
  if (revealDelay) holdXp(amount, revealDelay)

  if (r.newForms.length) set({ dex: { ...get().dex, ...Object.fromEntries(r.newForms.map((id) => [id, true])) } })
  const becameMaster = r.becameMaster && !get().mastered.includes(r.line.key)
  if (becameMaster) set({ mastered: [...get().mastered, r.line.key] })

  later(revealDelay, () => {
    toast(text ?? `+${amount} EXP`)
    if (r.levelAfter > r.levelBefore) {
      triggerLevelUp()
      toast(`${r.line.names[r.stageBefore]} grew to Lv${r.levelAfter}`)
      if (!r.evolved) setTimeout(feedback.levelUp, soundDelay)
    }
  })
  if (r.evolved) pushMoment({ kind: 'evolve', from: r.stageBefore, to: r.stageAfter }, revealDelay + evolveDelay)
  if (becameMaster) pushMoment({ kind: 'mastered' }, revealDelay + evolveDelay)
}

// ---- partner ----
// Choosing a partner files the outgoing one's EXP away (see logic/rules.js switchPartner) and
// restores the chosen line's own EXP if it was raised before. The new partner comes home in person,
// so any companion out on display goes back: what's on screen is what earns the EXP.
export function choosePartner(region, index) {
  const next = switchPartner(get(), region, index)
  if (!next) return
  set({ ...next, companion: null })
  closeChooser()
}

// Session companion: any registered (unlocked) Pokémon, or null for the partner.
export function setCompanion(id) {
  if (id !== null && !get().dex[id]) return
  set({ companion: id })
}

// Wipe everything and return to the partner chooser. The only deliberate empty save.
export function resetAll() {
  intent.reset = true
  resetUi()
  set(initial())
}

// Game state only (used when the local game belongs to a different account, or on sign-out).
export const resetGame = () => set(initial())

// ---- settings ----
export function setSound(on) {
  setSoundEnabled(on)
  set({ settings: { ...get().settings, sound: on } })
}
// The trainer's picture (profile, leaderboard, friends). Independent of the partner and the companion; only a
// registered form can be chosen, and null goes back to showing the partner.
export function setAvatar(id) {
  if (id !== null && !get().dex[id]) return
  set({ settings: { ...get().settings, avatar: id } })
}

// The equipped profile frame (data/frames.js): Classic, or any frame an achievement has unlocked.
// Returns whether it was put on. Saved in settings, so it syncs and reaches the leaderboard (store/account.js).
export function setFrame(id) {
  const frame = id === 'classic' ? null : id
  if (frame && !frameUnlocked(get().achievements, frame)) return false
  set({ settings: { ...get().settings, frame } })
  return true
}
export const setAlarm = (on) => set({ settings: { ...get().settings, alarm: on } })
// alarm details: volume, vibration, ring length, gentle start (values are limited in logic/alarmSettings.js)
export const setAlarmOption = (patch) => set({ settings: { ...get().settings, ...patch } })
export const setAutoBreak = (on) => set({ settings: { ...get().settings, autoBreak: on } })
export const setLongBreakEvery = (n) => set({ settings: { ...get().settings, longBreakEvery: clampLongBreakEvery(n) } })
export const setNotify = (on) => set({ settings: { ...get().settings, notify: on } })
export const setDailyGoal = (n) => set({ settings: { ...get().settings, dailyGoal: clampDailyGoal(n) } })
// Length of a mode in minutes (focus, short break, long break). Takes effect on the next session of that mode.
export function setModeMinutes(mode, n) {
  set({ settings: { ...get().settings, [MODE_LIMITS[mode].key]: clampModeMinutes(mode, n) } })
}

// ---- tasks ----
// At most five new tasks per day; the check lives here, not only in the input, so rapid taps or any other
// caller can't get past it. Returns { ok, reason } so the UI can explain a refusal.
export function addTask(title) {
  const daily = todayDaily()
  const result = addTaskTo(get().tasks, title, uuid(), daily.tasksAdded ?? 0, taskLimit())
  if (result.ok) set({ tasks: result.tasks, daily: { ...daily, tasksAdded: (daily.tasksAdded ?? 0) + 1 } })
  return { ok: result.ok, reason: result.reason }
}

export function toggleTask(id) {
  const { tasks, reward } = toggleTaskIn(get().tasks, id)
  set({ tasks })
  // The check mark renders first; the reward bookkeeping runs on the next tick so the tap feels instant.
  if (reward) {
    setTimeout(() => {
      logEvent('task')
      awardXp(taskXp(), { soundDelay: 250 }) // taskXp() is XP_TASK unless dev test mode is on
    }, 0)
  }
}

export const removeTask = (id) => set({ tasks: get().tasks.filter((t) => t.id !== id) })

// ---- timer ----
// The timer is one record: mode, whether it runs, when it ends, what is left, and the length this
// session was started with (`total`). Notifications and the screen both read it; neither keeps a copy.
const totalFor = (mode) => totalMsFor(mode, get().settings)
export const timerTotal = (t) => t.total ?? totalMsFor(t.mode, get().settings)
// A fresh record for `mode`. A focus session parked during a break (logic/timer.js) rides along untouched.
const idle = (mode) => ({ mode, running: false, endsAt: 0, left: totalFor(mode), total: totalFor(mode), startedAt: null, cycle: get().timer.cycle ?? 0, parked: get().timer.parked ?? null })

// ---- sharing the timer with the trainer's other devices (store/live.js) ----
// A press on this device (or this device finishing its own session) makes it the session's owner, and the other
// devices hear about it. Listeners are registered by store/live.js, which this store must not import.
const timerListeners = new Set()
export const onTimerAction = (fn) => {
  timerListeners.add(fn)
  return () => timerListeners.delete(fn)
}
function acted() {
  if (get().timer.remote) set({ timer: { ...get().timer, remote: false } })
  timerListeners.forEach((fn) => fn())
}
// Another device acted: take its timer as it is. Not an action of this device, so nothing is sent back.
export const applyRemoteTimer = (timer) => set({ timer })
// Whether this device may finish a session whose time is up. store/live.js closes it briefly after launch or
// returning to the foreground, until it has checked that no other device changed the session meanwhile.
let finishGate = () => true
export const setFinishGate = (fn) => {
  finishGate = fn
}

export function startTimer() {
  const t = get().timer
  if (t.running) return // a second tap must not move the end time
  const now = Date.now()
  const total = timerTotal(t)
  // startedAt is the first press of this session (kept across pauses); the server uses it to check the minutes could have elapsed
  set({ timer: { ...t, total, running: true, endsAt: now + t.left, startedAt: t.startedAt ?? now - (total - t.left) } })
  acted()
}

export function pauseTimer() {
  const t = get().timer
  if (!t.running) return
  set({ timer: { ...t, running: false, left: Math.max(0, t.endsAt - Date.now()) } })
  acted()
}

// "Once more" (the repeat button): arms or disarms the session under way (logic/timer.js). Arming a session mirrored
// from another device takes it over, since this is the device that will run it again.
export function toggleRepeat() {
  const next = toggledRepeat(get().timer)
  if (next === get().timer) return
  set({ timer: next })
  acted()
  toast(next.repeat ? 'Runs once more, no alarm' : 'Repeat off')
}

// Resetting a focus session that had started counts as giving up (used for completion rate).
export function resetTimer() {
  const t = get().timer
  const left = t.running ? t.endsAt - Date.now() : t.left
  if (t.mode === 'focus' && left < timerTotal(t) - 60000) logEvent('quit')
  set({ timer: idle(t.mode) })
  acted()
}

// Switching modes never throws away a paused focus session: taking a break parks it and coming back to focus
// resumes it (logic/timer.js switchMode). A running timer can't switch.
export function setMode(mode) {
  const next = switchMode(get().timer, mode, totalFor)
  if (next === get().timer) return
  set({ timer: next })
  acted()
}

// A fresh (unstarted) focus timer follows the chosen length; one that is paused mid-session keeps it.
function refreshIdleTimer() {
  const { timer } = get()
  if (timer.running || timer.left !== timerTotal(timer)) return
  const total = totalFor(timer.mode)
  if (timer.total !== total || timer.left !== total) set({ timer: { ...timer, left: total, total } })
}
useGame.subscribe((s, prev) => Object.values(MODE_LIMITS).some((m) => s.settings[m.key] !== prev.settings[m.key]) && refreshIdleTimer())

function finishTimer() {
  const { timer } = get()
  const { mode, endsAt } = timer
  const minutes = Math.round(timerTotal(timer) / 60000)
  // A session that ended while the app was away (screen dark, app closed) is completed as old news
  // (logic/alerts.js): the background alert already did the ringing, so no alarm, no fanfare, no stage and no
  // auto-started break now — any of those would be an alarm nobody asked for. The session, its EXP
  // and the streak still count, exactly as if the app had been open the whole time.
  const stale = completionIsStale(endsAt, get().settings)
  // "Once more": the same session starts again at once, and this end passes without alarm, stage or attack.
  const again = !!timer.repeat
  // First thing: stop or restart the clock. A second call (another tick, or the app reopening) then finds nothing
  // to finish.
  set({ timer: again ? repeatedRun(timer, timerTotal(timer)) : idle(mode) })
  acted() // the other devices see the session end (sent once this function's synchronous changes are done)
  if (mode !== 'focus') {
    if (mode === 'long') set({ timer: { ...get().timer, cycle: 0 } }) // a long break ends the cycle
    flushWrite()
    if (again) return toast('Same break again')
    if (stale) return toast('Break over. Back to it')
    // the alarm is the sound when it's on; otherwise a short jingle. The stage says the break is over either way.
    if (get().settings.alarm) ringAlarm(mode, get().settings)
    else feedback.quest()
    showEnding({ mode })
    return
  }

  const weekBefore = minutesInWeek(get().log) // for a league promotion, before this session counts
  logEvent('focus', { minutes })
  const session = { id: uuid(), endedAt: new Date(endsAt).toISOString(), minutes }
  if (timer.startedAt) session.startedAt = new Date(timer.startedAt).toISOString()
  set({ outbox: [...get().outbox, session] })
  recordActivity()
  const reward = sessionReward(minutes, streakFrom(get().log).current) // this session is already in the log
  const daily = countSession(get().daily, dayKey(), get().settings.dailyGoal, minutes)
  set({ daily: daily.daily })
  flushWrite() // the session is on disk before any animation starts

  // sessions since the last long break: with auto break on, every Nth session is followed by the long one
  const cycle = (get().timer.cycle ?? 0) + 1
  set({ timer: { ...get().timer, cycle } })
  const { autoBreak, longBreakEvery } = get().settings
  if (autoBreak && !stale && !again) setTimeout(() => startAutoBreak(cycle >= longBreakEvery ? 'long' : 'short'), AUTO_BREAK_AT)

  const weekAfter = minutesInWeek(get().log)
  const levelBefore = levelFor(get().partner?.xp ?? 0)
  const text = reward.bonus ? `+${reward.base} EXP · streak +${reward.bonus}` : `+${reward.base} EXP`

  if (again) {
    // the trainer is still studying: the EXP is banked and said in a toast, nothing more
    awardXp(reward.total, { text })
    if (daily.completesQuest) awardXp(daily.questXp, { text: `Daily goal +${daily.questXp} EXP` })
  } else if (stale) {
    // old news: the partner cheers and attacks in its habitat when the app opens, quietly
    triggerReact()
    setTimeout(triggerAttack, ATTACK_AT)
    awardXp(reward.total, { text, revealDelay: REVEAL_AT, evolveDelay: 900, soundDelay: 300 })
    if (daily.completesQuest) awardXp(daily.questXp, { text: `Daily goal +${daily.questXp} EXP`, revealDelay: REVEAL_AT + 1400, evolveDelay: 600 })
  } else {
    // Completing the daily goal is celebrated with the victory song alone, straight away, in place of the alarm.
    // With Sound off (or no track) the song can't play, so the alarm rings as usual and nothing goes unnoticed.
    const celebrate = daily.completesQuest && playDailyGoalMusic()
    const ringing = !celebrate && get().settings.alarm
    if (ringing) ringAlarm('focus', get().settings)
    else if (!celebrate) feedback.victory()
    awardXp(reward.total, { text, revealDelay: REVEAL_AT, evolveDelay: 900, soundDelay: 300 })
    if (daily.completesQuest) {
      if (!celebrate && !ringing) setTimeout(feedback.quest, REVEAL_AT + 1400)
      awardXp(daily.questXp, { text: `Daily goal +${daily.questXp} EXP`, revealDelay: REVEAL_AT + 1400, evolveDelay: 600 })
    }
    // The Session-End Stage plays the attack centre-stage (components/session/SessionEndStage.js), so the
    // habitat behind it stays still. Evolutions and other moments queue up and play once it is closed.
    const levelAfter = levelFor(get().partner?.xp ?? 0)
    showEnding({
      mode: 'focus',
      minutes,
      xp: reward.base,
      bonus: reward.bonus,
      questXp: daily.completesQuest ? daily.questXp : 0,
      levelUp: levelAfter > levelBefore ? levelAfter : null,
      goal: celebrate,
    })
  }

  const promotion = leagueUp(weekBefore, weekAfter)
  if (promotion) pushMoment({ kind: 'league', from: promotion.from.key, to: promotion.to.key, minutes: weekAfter }, REVEAL_AT + 1600)
}

// The break that follows the focus session that just ended: every Nth one (Settings > Long break every) is long.
export const nextBreakMode = () => ((get().timer.cycle ?? 0) >= get().settings.longBreakEvery ? 'long' : 'short')

// Auto break: once the celebration has played, move to the break and start it (the Pokémon falls asleep).
// Skipped if the trainer already did something else with the timer in the meantime.
function startAutoBreak(mode) {
  const t = get().timer
  if (t.running || t.mode !== 'focus' || t.left !== timerTotal(t)) return
  set({ timer: idle(mode) })
  startTimer()
}

// DEVELOPMENT ONLY (Settings > Testing): end the current session now, as if its clock had run out. It goes
// through finishTimer, so the rewards, daily goal and celebration are the real ones. The session is recorded
// at its full length, but its true start time travels with it, so the leaderboard server refuses it as too
// short: only this device's progress changes. Does nothing in a release build or when no session has started.
export function devFinishTimerNow() {
  if (!__DEV__) return false
  const t = get().timer
  if (!t.running && t.left === timerTotal(t)) return false
  set({ timer: { ...t, running: true, endsAt: Date.now() } })
  finishTimer()
  return true
}

// Finishes the session if its time is up. Runs on an interval, on foreground, and (web) from the single-shot wake in
// services/notifications.web.js, because a hidden tab runs the interval only about once a minute.
export function checkTimer() {
  const t = get().timer
  if (!t.running) return
  if (t.remote) {
    // another device owns this session and awards it; if it has gone quiet past the end, just clear it here
    if (remoteExpired(t, Date.now())) {
      set({ timer: idle(t.mode) })
      toast(t.mode === 'focus' ? 'Session finished on your other device' : 'Break over')
    }
    return
  }
  if (Date.now() >= t.endsAt && finishGate()) finishTimer()
}

setInterval(checkTimer, 500)
AppState.addEventListener('change', (next) => next === 'active' && checkTimer())
