// Game rules as pure functions: no storage, no UI. store/game.js applies the results, and
// tests/rules.test.mjs checks them. Keeping the arithmetic here is what makes "exactly once"
// checkable: every function takes the state it needs and returns the new values.
import {
  questXp, XP_PER_LEVEL, MASTER_LEVEL, MEGA_LEVEL, formKind, MAX_ACTIVE_TASKS, getLine, lineByKey, species, levelFor, stageFor, isFinalNormal, focusXp, streakBonus,
} from '../data/pokemon.js'

export const lineKeyOf = (partner) => (partner ? `${partner.region}-${partner.index}` : null)

// EXP for one finished focus session: a point per minute, plus the streak bonus on full-length sessions.
export function sessionReward(minutes, streak) {
  const base = focusXp(minutes)
  const bonus = streakBonus(minutes, streak)
  return { base, bonus, total: base + bonus }
}

// What gaining `amount` EXP does to a partner: new EXP, level, forms reached, mastery.
export function advance(partner, amount) {
  const line = getLine(partner.region, partner.index)
  const levelBefore = levelFor(partner.xp)
  const stageBefore = stageFor(levelBefore, line)
  const xp = partner.xp + amount
  const levelAfter = levelFor(xp)
  const stageAfter = stageFor(levelAfter, line)
  return {
    line,
    xp,
    levelBefore,
    levelAfter,
    stageBefore,
    stageAfter,
    newForms: line.ids.slice(stageBefore + 1, stageAfter + 1), // species ids to register in the Pokédex
    evolved: stageAfter > stageBefore,
    megaEvolved: !!line.mega && stageBefore < line.stages.length && stageAfter >= line.stages.length,
    becameMaster: levelBefore < MASTER_LEVEL && levelAfter >= MASTER_LEVEL,
  }
}

// A partner that has reached its last normal evolution can hand over to a new one.
export function canMoveOn(partner) {
  if (!partner) return false
  const line = getLine(partner.region, partner.index)
  return !!line && isFinalNormal(levelFor(partner.xp), line)
}

// Every line the trainer has started. A line's forms are registered in the Pokédex the moment it is chosen, so the
// Pokédex counts too: a line whose saved EXP went missing is still one already started, never a fresh unlock.
export function startedLines(state) {
  const fromDex = Object.keys(state.dex ?? {}).map((id) => species(Number(id))?.line.key)
  return new Set([...Object.keys(state.roster ?? {}), ...(state.mastered ?? []), ...(state.partner ? [lineKeyOf(state.partner)] : []), ...fromDex].filter(Boolean))
}

// New starters are earned, not repeated: the first is free, and each line raised to its last normal form earns
// exactly one more. Going back to a finished line (Train in the Pokédex) never earns another, because the count
// is over every line ever started, wherever it is now: the partner, set aside in the roster, or mastered before
// the roster existed. Returns how many new lines can still be started (0 or less: none).
export function newStartersLeft(state) {
  const started = startedLines(state)
  let finished = 0
  for (const key of started) {
    const line = lineByKey(key)
    if (line && canMoveOn({ region: line.region, index: line.index, xp: lineStanding(state, line).xp })) finished++
  }
  return 1 + finished - started.size
}

// Where a partner stands on Mega Evolution. Read-only: Mega itself is decided by stageFor(), which
// switches to the Mega form on its own once the final normal form reaches MEGA_LEVEL.
//   capable: the line has a canonical Mega form · atFinalForm: on its last normal evolution
//   active: already Mega · expToGo: EXP still needed for the Mega level (0 when reached)
//   kind: how the special form is named (FORM_KINDS: Mega Evolution, or Greninja's Bond Evolution)
export function megaStatus(partner) {
  const line = partner ? getLine(partner.region, partner.index) : null
  const level = levelFor(partner?.xp ?? 0)
  if (!line?.mega) return { capable: false, kind: null, name: null, level, requiredLevel: MEGA_LEVEL, atFinalForm: false, active: false, expToGo: 0 }
  return {
    capable: true,
    kind: formKind(line),
    name: line.mega.name,
    level,
    requiredLevel: MEGA_LEVEL,
    atFinalForm: isFinalNormal(level, line),
    active: stageFor(level, line) >= line.stages.length,
    expToGo: Math.max(0, (MEGA_LEVEL - 1) * XP_PER_LEVEL - partner.xp),
  }
}

// The EXP a line set aside resumes with. A line raised before roster existed has no filed EXP: it resumes
// at the point it counted as mastered.
const resumeXp = (roster, mastered, key) => Math.max(roster[key] ?? 0, mastered.includes(key) ? (MASTER_LEVEL - 1) * XP_PER_LEVEL : 0)

// Where a line stands right now, whether it is the partner or set aside: its EXP, level and current form's name.
export function lineStanding(state, line) {
  const xp = lineKeyOf(state.partner) === line.key ? state.partner.xp : resumeXp(state.roster, state.mastered, line.key)
  const level = levelFor(xp)
  return { xp, level, name: line.names[stageFor(level, line)] }
}

// Make `region`/`index` the partner. The outgoing partner's EXP is filed in `roster` (never lost, never
// lowered); a line that was raised before resumes where it was. Nothing here awards EXP or registers
// anything new for a line the trainer has already met, so going back and forth cannot duplicate rewards.
export function switchPartner(state, region, index) {
  const line = getLine(region, index)
  if (!line) return null
  const key = `${region}-${index}`
  const roster = { ...state.roster }
  if (state.partner) {
    const outgoing = lineKeyOf(state.partner)
    roster[outgoing] = Math.max(roster[outgoing] ?? 0, state.partner.xp)
  }
  const xp = resumeXp(roster, state.mastered, key)
  delete roster[key]
  const dex = { ...state.dex }
  line.ids.slice(0, stageFor(levelFor(xp), line) + 1).forEach((id) => (dex[id] = true))
  return { partner: { region, index, xp }, roster, dex }
}

// ---- tasks ----
export const openTasks = (tasks) => tasks.filter((t) => !t.done).length
// `added`: how many tasks were created today (a counter in `daily`, so finishing or deleting one does not give the slot back).
export const tasksFull = (added, limit = MAX_ACTIVE_TASKS) => added >= limit

// Adds a task unless it is empty or five were already added today. Existing tasks are never touched.
// `limit` defaults to the real cap; only the dev test mode (dev/testMode.js) ever passes another.
export function addTaskTo(tasks, title, id, added, limit = MAX_ACTIVE_TASKS) {
  const text = (title ?? '').trim()
  if (!text) return { ok: false, reason: 'empty', tasks }
  if (tasksFull(added, limit)) return { ok: false, reason: 'full', tasks }
  return { ok: true, reason: null, tasks: [{ id, title: text, done: false, rewarded: false }, ...tasks] }
}

// Checking a task off pays EXP once; un-checking and re-checking pays nothing.
export function toggleTaskIn(tasks, id) {
  const task = tasks.find((t) => t.id === id)
  if (!task) return { tasks, reward: false }
  const done = !task.done
  const reward = done && !task.rewarded
  return { tasks: tasks.map((t) => (t.id === id ? { ...t, done, rewarded: t.rewarded || reward } : t)), reward }
}

// ---- daily goal ----
// Counts one finished focus session for today. `claimed` flips once, when the goal is first met.
//  - the goal is locked for the day the first time it counts (`daily.goal`): changing it in Settings applies
//    from the next day, so it can't be lowered to finish early or raised to complete it a second time
//  - the reward is paid once a day and is worth half an EXP per minute focused that day (questXp)
// minutes: the length of the session just finished. Returns the reward as `questXp` when the goal completes.
export function countSession(daily, today, goal, minutes = 0) {
  const current = daily.day === today ? daily : { day: today, sessions: 0, claimed: false }
  const lockedGoal = current.goal ?? goal
  const sessions = current.sessions + 1
  const total = (current.minutes ?? 0) + minutes
  const completesQuest = sessions >= lockedGoal && !current.claimed
  return {
    daily: { ...current, goal: lockedGoal, sessions, minutes: total, claimed: current.claimed || completesQuest, ...(completesQuest ? { reward: questXp(total) } : {}) },
    completesQuest,
    questXp: completesQuest ? questXp(total) : 0,
  }
}

// Today's goal as it will be judged: the locked one once the day has started, else the setting.
export const goalFor = (daily, today, settingGoal) => (daily.day === today && daily.goal ? daily.goal : settingGoal)
