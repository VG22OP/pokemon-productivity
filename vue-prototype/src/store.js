import { reactive, ref, computed, watch } from 'vue'
import { MODES, XP_TASK, XP_FOCUS, getLine, levelFor, stageFor, XP_PER_LEVEL } from './data'

const KEY = 'pokeprod:v1'

const defaults = () => ({
  starter: null, // { region, index }
  xp: 0,
  tasks: [],
  streak: { current: 0, best: 0, last: null },
  sessions: 0,
  focusMinutes: 0,
  timer: { mode: 'focus', running: false, endsAt: 0, left: MODES.focus.minutes * 60000 },
})

function load() {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY))
    return saved ? { ...defaults(), ...saved } : defaults()
  } catch {
    return defaults()
  }
}

export const state = reactive(load())

watch(
  state,
  () => {
    try {
      localStorage.setItem(KEY, JSON.stringify(state))
    } catch {
      /* storage unavailable: app still works, just won't persist */
    }
  },
  { deep: true },
)

// ---- derived ----
export const line = computed(() => (state.starter ? getLine(state.starter.region, state.starter.index) : null))
export const level = computed(() => levelFor(state.xp))
export const stage = computed(() => stageFor(level.value))
export const xpIntoLevel = computed(() => state.xp % XP_PER_LEVEL)
export const pokemonName = computed(() => line.value?.names[stage.value] ?? '')

// ---- transient UI events ----
export const toasts = ref([])
export const attackKey = ref(0) // bump to play the attack animation
export const evolving = ref(null) // { from, to } stage indexes

function toast(text) {
  const id = Math.random()
  toasts.value.push({ id, text })
  setTimeout(() => (toasts.value = toasts.value.filter((t) => t.id !== id)), 1800)
}

// ---- days / streak ----
const dayKey = (d = new Date()) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`

function recordActivity() {
  const today = dayKey()
  const s = state.streak
  if (s.last === today) return
  const y = new Date()
  y.setDate(y.getDate() - 1)
  s.current = s.last === dayKey(y) ? s.current + 1 : 1
  s.best = Math.max(s.best, s.current)
  s.last = today
}

// A streak that was not continued yesterday or today is already broken
export const streakAlive = computed(() => {
  const y = new Date()
  y.setDate(y.getDate() - 1)
  return state.streak.last === dayKey() || state.streak.last === dayKey(y)
})

// ---- xp ----
function awardXp(amount) {
  const before = stage.value
  state.xp += amount
  toast(`+${amount} XP`)
  recordActivity()
  if (stage.value > before) evolving.value = { from: before, to: stage.value }
}

// ---- starter ----
export function chooseStarter(region, index) {
  state.starter = { region, index }
}

export function resetAll() {
  Object.assign(state, defaults())
}

// ---- tasks ----
export function addTask(title) {
  const t = title.trim()
  if (!t) return
  state.tasks.unshift({ id: Date.now() + Math.random(), title: t, done: false, rewarded: false })
}

export function toggleTask(task) {
  task.done = !task.done
  if (task.done && !task.rewarded) {
    task.rewarded = true // XP only once per task, so un-checking can't be farmed
    awardXp(XP_TASK)
  }
}

export function removeTask(id) {
  state.tasks = state.tasks.filter((t) => t.id !== id)
}

// ---- timer ----
const now = ref(Date.now())
setInterval(() => {
  now.value = Date.now()
  if (state.timer.running && now.value >= state.timer.endsAt) finishTimer()
}, 250)

export const remainingMs = computed(() =>
  state.timer.running ? Math.max(0, state.timer.endsAt - now.value) : state.timer.left,
)
export const totalMs = computed(() => MODES[state.timer.mode].minutes * 60000)

export function startTimer() {
  const t = state.timer
  t.endsAt = Date.now() + t.left
  now.value = Date.now()
  t.running = true
}

export function pauseTimer() {
  const t = state.timer
  t.left = Math.max(0, t.endsAt - Date.now())
  t.running = false
}

export function resetTimer() {
  state.timer.running = false
  state.timer.left = totalMs.value
}

export function setMode(mode) {
  if (state.timer.running) return
  state.timer.mode = mode
  state.timer.left = MODES[mode].minutes * 60000
}

function finishTimer() {
  const t = state.timer
  const wasFocus = t.mode === 'focus' || t.mode === 'demo'
  t.running = false
  t.left = totalMs.value
  if (!wasFocus) {
    toast('Break over!')
    return
  }
  state.sessions += 1
  state.focusMinutes += MODES[t.mode].minutes
  attackKey.value += 1
  awardXp(XP_FOCUS)
}
