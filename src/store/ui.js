import { create } from 'zustand'

// Transient UI state (never persisted).
// moments: full-screen reward beats (evolve / mastered), shown one at a time in order.
const initialUi = () => ({ toasts: [], attackKey: 0, levelKey: 0, active: null, queue: [], choosing: false, settings: false, friends: false, dexEntry: null })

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

// ---- in-place celebrations ----
export const triggerAttack = () => set({ attackKey: get().attackKey + 1 })
export const triggerLevelUp = () => set({ levelKey: get().levelKey + 1 })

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

// ---- friends page (opened from Ranks) ----
export const openFriends = () => set({ friends: true })
export const closeFriends = () => set({ friends: false })
export function resetUi() {
  clearTimeout(pending)
  pending = null
  set(initialUi())
}
