import { useSyncExternalStore } from 'react'

// Transient UI state (never persisted).
// moments: full-screen reward beats (evolve / badge / mastered), shown one at a time in order.
let ui = { toasts: [], attackKey: 0, levelKey: 0, active: null, queue: [], choosing: false }
const listeners = new Set()
let pending = null

function set(patch) {
  ui = { ...ui, ...patch }
  listeners.forEach((l) => l())
}

const subscribe = (l) => {
  listeners.add(l)
  return () => listeners.delete(l)
}

export const useUi = () => useSyncExternalStore(subscribe, () => ui)

// ---- toasts ----
export function toast(text) {
  const id = `${Date.now()}-${Math.random()}`
  set({ toasts: [...ui.toasts.slice(-2), { id, text }] }) // at most 3 on screen
}
export const dismissToast = (id) => set({ toasts: ui.toasts.filter((t) => t.id !== id) })

// ---- in-place celebrations ----
export const triggerAttack = () => set({ attackKey: ui.attackKey + 1 })
export const triggerLevelUp = () => set({ levelKey: ui.levelKey + 1 })

// ---- moments ----
function activateNext() {
  pending = null
  const [next, ...rest] = ui.queue
  set({ active: next ?? null, queue: rest })
}

export function pushMoment(moment, delayMs = 0) {
  set({ queue: [...ui.queue, moment] })
  if (!ui.active && !pending) pending = setTimeout(activateNext, delayMs)
}

export function finishMoment() {
  set({ active: null })
  if (ui.queue.length) pending = setTimeout(activateNext, 350)
}

// The partner keeps its old form on screen until its evolution moment has played.
export const heldEvolution = (state) => [state.active, ...state.queue].find((m) => m?.kind === 'evolve') ?? null

// ---- partner chooser (after mastering a partner) ----
export const openChooser = () => set({ choosing: true })
export const closeChooser = () => set({ choosing: false })
