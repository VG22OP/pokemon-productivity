// The shape of a saved game, and how any older shape is brought up to date. Pure: no React Native,
// no storage, so it can be tested directly (tests/save.test.mjs) and used by both the local store
// (store/game.js) and the cloud sync (store/cloudSave.js).
//
// Rules this file keeps:
//  - Additive only: a field missing from an old save gets a default, it never erases anything else.
//  - Running it twice gives the same result, so a migration can never award anything twice.
//  - Nothing is invented: progress (xp, dex, mastered, roster, log) is copied as it was found. The one repair:
//    a line in the Pokédex whose EXP is missing gets back the EXP its furthest registered form needed (repairRoster).
import { ALARM_DEFAULTS, normalizeAlarm } from './alarmSettings.js'
import { sanitizePhases } from './achievements.js'
import { isFrameId } from '../data/frames.js'
import { MODES, MODE_LIMITS, FOCUS_DEFAULT, DAILY_GOAL, XP_PER_LEVEL, getLine, species, stageFor, levelFor, clampModeMinutes, clampDailyGoal, clampLongBreakEvery } from '../data/pokemon.js'

export const LOG_CAP = 3000 // activity entries kept for analytics (on the device and in a merged save)

export const initialGame = () => ({
  partner: null, // { region, index, xp }
  companion: null, // species id of an unlocked Pokémon shown on the home screen instead of the partner (EXP still goes to the partner)
  mastered: [], // line keys raised to MASTER_LEVEL
  roster: {}, // { [lineKey]: xp } partners set aside: their progress waits here until they are chosen again
  dex: {}, // { [speciesId]: true } forms registered
  tasks: [], // { id, title, done, rewarded }
  streak: { current: 0, best: 0, last: null },
  daily: { day: null, sessions: 0, claimed: false },
  settings: { sound: true, notify: true, focusMinutes: FOCUS_DEFAULT, breakMinutes: 5, longBreakMinutes: 15, dailyGoal: DAILY_GOAL, avatar: null, frame: null, autoBreak: false, longBreakEvery: 4, ...ALARM_DEFAULTS },
  timer: { mode: 'focus', running: false, endsAt: 0, left: FOCUS_DEFAULT * 60000, total: FOCUS_DEFAULT * 60000, startedAt: null, cycle: 0, parked: null, remote: false, repeat: false },
  log: [], // { t, kind: 'focus' | 'quit' | 'task', minutes? } — source for the profile analytics
  outbox: [], // finished focus sessions waiting to be uploaded to the leaderboard
  pokemonEpoch: 0, // bumped by a deliberate server-side reset of Pokémon progress (see pokemonResetFrom)
  wipeEpoch: 0, // bumped by a deliberate server-side wipe of the whole game (see wipeFrom)
  achievements: null, // { [achievementId]: phases reached } (logic/achievements.js); null until first counted, so that count is silent
})

// Fields that make up the trainer's cloud save (the timer and upload queue stay on the device).
// Whether a save revision another device reported (GET /live's saveRev) means there is newer progress to fetch:
// it is a real revision, and either this device has none yet or it is past the one this device last synced.
export const newerSaveRev = (reported, synced) => Number.isInteger(reported) && reported > 0 && (synced == null || reported > synced)

export const SYNC_KEYS = ['partner', 'companion', 'mastered', 'roster', 'dex', 'tasks', 'streak', 'daily', 'settings', 'log', 'pokemonEpoch', 'wipeEpoch', 'achievements']

// The Pokémon side of a save: what a Pokémon reset clears. History (log, streak, daily, tasks) is never part of it.
export const POKEMON_KEYS = ['partner', 'companion', 'mastered', 'roster', 'dex']

// The cloud save carries a newer Pokémon reset than this device has seen: take its Pokémon fields as they are
// (and drop the chosen picture), keep everything else from this device. Returns null when there is nothing to apply.
export function pokemonResetFrom(local, cloudData) {
  const epoch = Number(cloudData?.pokemonEpoch) || 0
  if (epoch <= (Number(local?.pokemonEpoch) || 0)) return null
  const fresh = adoptFromCloud(cloudData)
  return {
    ...Object.fromEntries(POKEMON_KEYS.map((k) => [k, fresh[k]])),
    settings: { ...local.settings, avatar: fresh.settings.avatar },
    pokemonEpoch: epoch,
  }
}

// The cloud save carries a newer full wipe than this device has seen: the cloud save replaces this device's
// game entirely, and sessions still waiting to upload are dropped (they belong to the wiped history).
// The running timer is kept. Returns null when there is nothing to apply.
export function wipeFrom(local, cloudData) {
  const epoch = Number(cloudData?.wipeEpoch) || 0
  if (epoch <= (Number(local?.wipeEpoch) || 0)) return null
  return { ...adoptFromCloud(cloudData), outbox: [], wipeEpoch: epoch }
}

export const totalMsFor = (mode, settings) => clampModeMinutes(mode, settings?.[MODE_LIMITS[mode].key]) * 60000

const isObject = (v) => v !== null && typeof v === 'object' && !Array.isArray(v)
const arrayOr = (v, d) => (Array.isArray(v) ? v : d)

export const normalizeSettings = (s) => {
  const merged = { ...initialGame().settings, ...(isObject(s) ? s : {}) }
  return {
    ...merged,
    focusMinutes: clampModeMinutes('focus', merged.focusMinutes),
    breakMinutes: clampModeMinutes('short', merged.breakMinutes),
    longBreakMinutes: clampModeMinutes('long', merged.longBreakMinutes),
    dailyGoal: clampDailyGoal(merged.dailyGoal),
    // the trainer's picture: a species id, or null to show the partner
    autoBreak: !!merged.autoBreak,
    ...normalizeAlarm(merged),
    longBreakEvery: clampLongBreakEvery(merged.longBreakEvery),
    avatar: species(merged.avatar) ? merged.avatar : null,
    frame: isFrameId(merged.frame) && merged.frame !== 'classic' ? merged.frame : null, // the equipped profile frame (data/frames.js); null = Classic
  }
}

// A focus session set aside while a break runs (logic/timer.js switchMode): kept only if it still makes sense.
function normalizeParked(p) {
  if (!isObject(p) || !(Number.isFinite(p.total) && p.total > 0) || !(Number.isFinite(p.left) && p.left > 0)) return null
  return { left: Math.min(p.left, p.total), total: p.total, startedAt: Number.isFinite(p.startedAt) ? p.startedAt : null }
}

function normalizeTimer(saved, settings) {
  const base = initialGame().timer
  if (!isObject(saved) || !MODES[saved.mode]) return { ...base, left: totalMsFor('focus', settings), total: totalMsFor('focus', settings) }
  const total = Number.isFinite(saved.total) && saved.total > 0 ? saved.total : totalMsFor(saved.mode, settings)
  const left = Number.isFinite(saved.left) ? Math.min(total, Math.max(0, saved.left)) : total
  return {
    mode: saved.mode,
    running: !!saved.running,
    endsAt: Number.isFinite(saved.endsAt) ? saved.endsAt : 0,
    left,
    total,
    startedAt: Number.isFinite(saved.startedAt) ? saved.startedAt : null,
    cycle: Number.isFinite(saved.cycle) ? saved.cycle : 0,
    parked: normalizeParked(saved.parked),
    remote: !!saved.remote, // mirrored from another device, which owns it (logic/live.js)
    repeat: !!saved.repeat, // runs once more when it ends (logic/timer.js toggledRepeat)
  }
}

// Bring any saved game (current, older, or the pre-Zustand format) to the current shape.
// The least EXP that reaches a form: none for the first, the evolution level for the others, the Mega level for Mega.
const xpForStage = (line, stage) => (stage === 0 ? 0 : ((stage >= line.stages.length ? line.mega.level : line.evolve[stage - 1]) - 1) * XP_PER_LEVEL)

// A set-aside line's EXP can only grow, and a form is registered only once it was reached. So a line in the Pokédex
// with no EXP on file (or less than its forms needed) lost it, and it comes back at the least EXP that reaches its
// furthest registered form: never lower than before, never past what the Pokédex shows. The partner keeps its own
// EXP, and lines mastered before the roster existed resume from that (logic/rules.js). Running it twice changes nothing.
export function repairRoster({ roster, dex, partner, mastered }) {
  const out = { ...roster }
  const partnerKey = partner ? `${partner.region}-${partner.index}` : null
  for (const id of Object.keys(dex)) {
    const form = species(Number(id))
    if (!form || form.line.key === partnerKey || mastered.includes(form.line.key)) continue
    const floor = xpForStage(form.line, form.stage)
    out[form.line.key] = Math.max(Number(out[form.line.key]) || 0, floor)
  }
  return out
}

export function normalizeGame(saved) {
  const base = initialGame()
  if (!isObject(saved)) return base

  // pre-Zustand format: { starter: { region, index }, xp, tasks, streak }
  if (!saved.partner && saved.starter) {
    const line = getLine(saved.starter.region, saved.starter.index)
    const xp = saved.xp ?? 0
    const dex = {}
    if (line) line.ids.slice(0, stageFor(levelFor(xp), line) + 1).forEach((id) => (dex[id] = true))
    return {
      ...base,
      partner: { region: saved.starter.region, index: saved.starter.index, xp },
      dex,
      tasks: arrayOr(saved.tasks, []),
      streak: isObject(saved.streak) ? saved.streak : base.streak,
    }
  }

  const settings = normalizeSettings(saved.settings)
  const partner = isObject(saved.partner) && getLine(saved.partner.region, saved.partner.index) ? { ...saved.partner, xp: Math.max(0, saved.partner.xp ?? 0) } : null
  const mastered = arrayOr(saved.mastered, [])
  const dex = isObject(saved.dex) ? saved.dex : {}
  return {
    ...base,
    partner,
    companion: species(saved.companion) ? saved.companion : null,
    mastered,
    roster: repairRoster({ roster: isObject(saved.roster) ? saved.roster : {}, dex, partner, mastered }),
    dex,
    tasks: arrayOr(saved.tasks, []).map(({ id, title, done, rewarded }) => ({ id, title, done: !!done, rewarded: !!rewarded })),
    streak: isObject(saved.streak) ? { ...base.streak, ...saved.streak } : base.streak,
    daily: isObject(saved.daily) ? { ...base.daily, ...saved.daily } : base.daily,
    settings,
    timer: normalizeTimer(saved.timer, settings),
    log: arrayOr(saved.log, []),
    outbox: arrayOr(saved.outbox, []),
    pokemonEpoch: Number(saved.pokemonEpoch) || 0,
    wipeEpoch: Number(saved.wipeEpoch) || 0,
    achievements: sanitizePhases(saved.achievements),
  }
}

// Just the cloud-synced fields of a (possibly older) server save, defaults filled in for anything
// the save predates. This is what a device adopts from the cloud; it never touches the timer.
export function adoptFromCloud(data) {
  const full = normalizeGame({ ...data, partner: data?.partner ?? null })
  return Object.fromEntries(SYNC_KEYS.map((k) => [k, full[k]]))
}

// Rough "how far along" measure, used only to settle a two-device conflict (higher wins).
export const progressScore = (d) =>
  (d?.partner?.xp ?? 0) +
  Object.values(d?.roster ?? {}).reduce((n, xp) => n + (Number(xp) || 0), 0) +
  (d?.mastered?.length ?? 0) * 1000 +
  Object.keys(d?.dex ?? {}).length * 20 +
  (d?.log?.length ?? 0) * 0.1

// Two devices changed the game since they last agreed (same Pokémon/wipe epoch). Instead of letting the one with
// more progress overwrite the other, combine them so nothing either device earned is lost:
//  - things that only grow are united: Pokédex, mastered lines, history (log entries are the same event when
//    they share time and kind), and each set-aside line keeps its higher EXP;
//  - the partner with more EXP is kept when both are on the same line, otherwise this device's choice stands;
//  - streak and daily take the later day; everything the trainer edits by hand (tasks, settings, companion,
//    achievements) keeps this device's version, because this is the device that just acted.
// Pure and idempotent: merging the result with either input again changes nothing more.
const logKey = (e) => `${e?.t}:${e?.kind}`
const sameLine = (a, b) => !!a && !!b && a.region === b.region && a.index === b.index

export function mergeConflict(local, server) {
  const l = adoptFromCloud(local)
  const s = adoptFromCloud(server)
  const seen = new Set()
  const log = [...l.log, ...s.log]
    .filter((e) => !seen.has(logKey(e)) && seen.add(logKey(e)))
    .sort((a, b) => (a.t ?? 0) - (b.t ?? 0))
    .slice(-LOG_CAP)
  const roster = { ...s.roster }
  for (const [k, xp] of Object.entries(l.roster)) roster[k] = Math.max(Number(xp) || 0, Number(roster[k]) || 0)
  const partner = sameLine(l.partner, s.partner) && (s.partner.xp ?? 0) > (l.partner.xp ?? 0) ? s.partner : l.partner
  const later = (a, b, key) => ((a?.[key] ?? '') >= (b?.[key] ?? '') ? a : b)
  return {
    ...l,
    partner,
    mastered: [...new Set([...l.mastered, ...s.mastered])],
    roster,
    dex: { ...s.dex, ...l.dex },
    log,
    streak: later(l.streak, s.streak, 'last'),
    daily: later(l.daily, s.daily, 'day'),
    pokemonEpoch: l.pokemonEpoch,
    wipeEpoch: l.wipeEpoch,
  }
}
