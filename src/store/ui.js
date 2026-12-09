import { create } from 'zustand'

// Transient UI state (never persisted).
// moments: full-screen reward beats (evolve / mastered), shown one at a time in order.
// heldXp: EXP already saved but not yet shown, so the bar fills after the attack instead of before it.
// ending: the session that just ended, shown full-screen by the Session-End Stage until dismissed.
// trainer: the leaderboard entry open in the trainer sheet.
const initialUi = () => ({ music: false, toasts: [], attackKey: 0, levelKey: 0, reactKey: 0, heldXp: 0, active: null, queue: [], choosing: false, settings: false, friends: false, dexEntry: null, avatarPicker: false, alarm: null, ending: null, trainer: null })

export const useUi = create(initialUi)

const set = useUi.setState
const get = useUi.getState
let pending = null

// ---- toasts ----
export function toast(text) {
  const id = `${Date.now()}-${Math.random()}`
  set({ toasts: [...get().toasts.slice(-2), { id, text }] }) // at most 3 on screen
}
export const dismissToast = (id) => set({ toasts: get().toasts.filter((t) => t.id !== id) })

// ---- music (daily-goal song): true while a track plays, so the Stop pill can show ----
export const setMusicPlaying = (music) => set({ music })

// ---- session end (components/session/SessionEndStage.js) ----
// payload: { mode: 'focus' | 'short' | 'long', xp, questXp, levelUp, goal } — what ended and what it earned.
// Closing it also silences the alarm or song: services/sessionEnd.js dismissEnding (it owns those imports).
export const showEnding = (payload) => set({ ending: { ...payload, at: Date.now() } })
export const clearEnding = () => set({ ending: null })

// ---- trainer sheet (components/ranks/TrainerSheet.js): a leaderboard entry, or null ----
export const openTrainer = (entry) => set({ trainer: entry })
export const closeTrainer = () => set({ trainer: null })

// ---- in-place celebrations ----
export const triggerAttack = () => set({ attackKey: get().attackKey + 1 })
export const triggerLevelUp = () => set({ levelKey: get().levelKey + 1 })
export const triggerReact = () => set({ reactKey: get().reactKey + 1 })

// Hide `amount` EXP from the bar for `ms`. A plain timer releases it, so it can't get stuck if an animation doesn't finish.
export function holdXp(amount, ms) {
  set({ heldXp: get().heldXp + amount })
  setTimeout(() => set({ heldXp: Math.max(0, get().heldXp - amount) }), ms)
}

// ---- moments ----
function activateNext() {
  pending = null
  const [next, ...rest] = get().queue
  set({ active: next ?? null, queue: rest })
}

export function pushMoment(moment, delayMs = 0) {
  set({ queue: [...get().queue, moment] })
  if (!get().active && !pending) pending = setTimeout(activateNext, delayMs)
}

export function finishMoment() {
  set({ active: null })
  if (get().queue.length) pending = setTimeout(activateNext, 350)
}

// The partner keeps its old form on screen until its evolution moment has played.
export const heldEvolution = (s) => [s.active, ...s.queue].find((m) => m?.kind === 'evolve') ?? null

// ---- partner chooser (after mastering a partner) ----
export const openChooser = () => set({ choosing: true })
export const closeChooser = () => set({ choosing: false })

// ---- settings page ----
export const openSettings = () => set({ settings: true })
export const closeSettings = () => set({ settings: false })

// ---- Pokédex entry (full view of one unlocked Pokémon) ----
export const openDexEntry = (id) => set({ dexEntry: id })
export const closeDexEntry = () => set({ dexEntry: null })

export const openAvatarPicker = () => set({ avatarPicker: true })
export const closeAvatarPicker = () => set({ avatarPicker: false })

// ---- friends page (opened from Ranks) ----
export const openFriends = () => set({ friends: true })
export const closeFriends = () => set({ friends: false })
export function resetUi() {
  clearTimeout(pending)
  pending = null
  set(initialUi())
}
