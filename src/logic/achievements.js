// Achievement progress as pure functions (store/achievements.js applies them, tests/achievements.test.mjs
// checks them). Every value is worked out from what the game already records: the activity log, the
// Pokédex, the partner and the lines set aside. The phases reached are kept in the save and only ever go
// up (mergePhases), so a frame, once earned, stays earned even if old log entries are trimmed.
import { ACHIEVEMENTS, achievementById } from '../data/achievements.js'
import { CLASSIC } from '../data/frames.js'
import { minutesByDay, streakFrom, bestWeekMinutes } from '../data/analytics.js'
import { MASTER_LEVEL, levelFor, lineByKey, species } from '../data/pokemon.js'

const sessionMinutes = (e) => e.minutes ?? 25
const keyOf = (p) => `${p.region}-${p.index}`

// A line counts as fully evolved at its last normal evolution. A lone evolved form (no evolutions of its
// own) has nothing to reach, so it counts once it has been fully raised.
const fullyEvolved = (line, xp) => levelFor(xp) >= (line.evolve.length ? line.evolve[line.evolve.length - 1] : MASTER_LEVEL)

// The values achievements are measured on (data/achievements.js `metric`).
export function achievementStats({ log = [], dex = {}, roster = {}, partner = null, mastered = [] }, now = Date.now()) {
  const focus = log.filter((e) => e.kind === 'focus')
  const evolved = new Set(mastered)
  const check = (key, xp) => {
    const line = lineByKey(key)
    if (line && fullyEvolved(line, Number(xp) || 0)) evolved.add(key)
  }
  for (const [key, xp] of Object.entries(roster)) check(key, xp)
  if (partner) check(keyOf(partner), partner.xp)
  const forms = Object.keys(dex).filter((id) => dex[id]).map(Number)
  return {
    activeDays: minutesByDay(log).size,
    tasksDone: log.filter((e) => e.kind === 'task').length,
    dexForms: forms.length,
    megaForms: forms.filter((id) => species(id)?.mega).length,
    bestStreak: streakFrom(log, now).best,
    focusHours: focus.reduce((n, e) => n + sessionMinutes(e), 0) / 60,
    deepSessions: focus.filter((e) => sessionMinutes(e) >= 50).length,
    linesEvolved: evolved.size,
    bestWeek: bestWeekMinutes(log),
  }
}

// How many phases of each achievement the values reach: { [id]: 0..4 }.
export function phasesFor(stats) {
  return Object.fromEntries(ACHIEVEMENTS.map((a) => [a.id, a.phases.filter((target) => (stats[a.metric] ?? 0) >= target).length]))
}

// One achievement's standing for display. `fraction` is how far into the current phase (1 when complete).
export function progressOf(achievement, value) {
  const phase = achievement.phases.filter((target) => value >= target).length
  const next = achievement.phases[phase] ?? null
  const from = phase ? achievement.phases[phase - 1] : 0
  const fraction = next === null ? 1 : Math.max(0, Math.min(1, (value - from) / (next - from)))
  return { phase, next, fraction, complete: next === null }
}

// Combine stored phases with newly computed ones: each achievement keeps the higher of the two.
export function mergePhases(stored, computed) {
  return Object.fromEntries(ACHIEVEMENTS.map((a) => [a.id, Math.max(stored?.[a.id] ?? 0, computed?.[a.id] ?? 0)]))
}

// What went up between two phase maps, in catalogue order: [{ id, phase, complete }].
export function newlyReached(before, after) {
  return ACHIEVEMENTS.filter((a) => (after?.[a.id] ?? 0) > (before?.[a.id] ?? 0)).map((a) => ({
    id: a.id,
    phase: after[a.id],
    complete: after[a.id] >= a.phases.length,
  }))
}

// Frames the trainer may wear: Classic, plus the frame of every completed achievement.
export function unlockedFrameIds(phases) {
  return [CLASSIC.id, ...ACHIEVEMENTS.filter((a) => (phases?.[a.id] ?? 0) >= a.phases.length).map((a) => a.frame.id)]
}

export const frameUnlocked = (phases, frameId) => unlockedFrameIds(phases).includes(frameId)

// A stored phase map from an older or foreign save: known achievements only, whole numbers within range.
// null (never computed) stays null, so the first count after an update happens silently.
export function sanitizePhases(value) {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) return null
  return Object.fromEntries(
    ACHIEVEMENTS.map((a) => {
      const n = Math.floor(Number(value[a.id]))
      return [a.id, Number.isFinite(n) ? Math.max(0, Math.min(a.phases.length, n)) : 0]
    }),
  )
}

export { achievementById }
