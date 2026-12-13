import test from 'node:test'
import assert from 'node:assert/strict'
import { normalizeGame, adoptFromCloud, initialGame, progressScore, mergeConflict, SYNC_KEYS, totalMsFor } from '../src/logic/save.js'
import { stageFor, getLine, levelFor } from '../src/data/pokemon.js'
import { mergeSave } from '../server/src/saveRules.ts'

// A save written by the previous version (store version 4): Onix raised past the old "Mega Steelix" form,
// a streak, tasks, a day of progress, an unfinished running timer, and an upload queue.
const v4 = () => ({
  partner: { region: 'special', index: 1, xp: 700 },
  companion: 25,
  mastered: ['kanto-1'],
  dex: { 4: true, 5: true, 6: true, 25: true, 95: true, 208: true, 10072: true },
  tasks: [
    { id: 't1', title: 'read', done: true, rewarded: true },
    { id: 't2', title: 'write', done: false, rewarded: false },
  ],
  streak: { current: 5, best: 9, last: '2026-10-22' },
  daily: { day: '2026-10-22', sessions: 3, claimed: false },
  settings: { sound: false },
  timer: { mode: 'focus', running: true, endsAt: 1_900_000_000_000, left: 900000 },
  log: [{ t: 1, kind: 'focus', minutes: 25 }, { t: 2, kind: 'task' }],
  outbox: [{ id: 'abc', endedAt: '2026-10-22T10:00:00.000Z', minutes: 25 }],
})

test('a v4 save loads with all progress unchanged', () => {
  const old = v4()
  const next = normalizeGame(old)
  assert.deepEqual(next.partner, old.partner)
  assert.equal(levelFor(next.partner.xp), 15)
  assert.equal(next.companion, 25)
  assert.deepEqual(next.mastered, old.mastered)
  assert.deepEqual(next.dex, old.dex, 'every registered form survives, Mega Steelix included')
  assert.deepEqual(next.tasks, old.tasks)
  assert.deepEqual(next.streak, old.streak)
  assert.deepEqual(next.daily, old.daily)
  assert.deepEqual(next.log, old.log)
  assert.deepEqual(next.outbox, old.outbox)
  assert.equal(next.settings.sound, false, 'an existing setting is kept')
})

test('new fields get defaults without touching anything else', () => {
  const next = normalizeGame(v4())
  // Pikachu is registered with no EXP on file: the repair files the EXP Pikachu needed (Lv5), nothing more
  assert.deepEqual(next.roster, { 'special-0': (getLine('special', 0).evolve[0] - 1) * 50 })
  assert.equal(next.settings.focusMinutes, 25)
  assert.equal(next.settings.dailyGoal, 4)
  assert.equal(next.settings.notify, true)
  assert.equal(next.timer.total, 25 * 60000, 'an old 25-minute session keeps its length')
  assert.equal(next.timer.running, true)
  assert.equal(next.timer.endsAt, 1_900_000_000_000)
  assert.equal(next.timer.left, 900000)
})

test('normalising twice changes nothing (safe to repeat, nothing awarded again)', () => {
  const once = normalizeGame(v4())
  const twice = normalizeGame(once)
  assert.deepEqual(twice, once)
  assert.equal(once.log.length, 2)
  assert.equal(once.outbox.length, 1)
})

test('missing fields do not erase the ones that are present', () => {
  const next = normalizeGame({ partner: { region: 'kanto', index: 0, xp: 123 }, dex: { 1: true } })
  assert.equal(next.partner.xp, 123)
  assert.deepEqual(next.dex, { 1: true })
  assert.deepEqual(next.tasks, [])
  assert.equal(next.streak.current, 0)
})

test('an Onix partner above Lv12 now shows Steelix and keeps Mega Steelix registered', () => {
  const next = normalizeGame(v4())
  const line = getLine(next.partner.region, next.partner.index)
  assert.equal(line.names[stageFor(levelFor(next.partner.xp), line)], 'Steelix')
  assert.equal(next.dex[10072], true)
})

test('out-of-range settings are clamped, not trusted', () => {
  const next = normalizeGame({ ...v4(), settings: { sound: true, focusMinutes: 500, dailyGoal: 0 } })
  assert.equal(next.settings.focusMinutes, 60)
  assert.equal(next.settings.dailyGoal, 1)
})

test('the pre-Zustand save format still loads', () => {
  const next = normalizeGame({ starter: { region: 'kanto', index: 1 }, xp: 300, tasks: [{ id: 'a', title: 'x', done: false, rewarded: false }], streak: { current: 2, best: 2, last: null } })
  assert.deepEqual(next.partner, { region: 'kanto', index: 1, xp: 300 })
  assert.ok(next.dex[4] && next.dex[5] && !next.dex[6])
  assert.equal(next.tasks.length, 1)
})

test('garbage never throws and never invents progress', () => {
  for (const bad of [null, undefined, 5, 'x', [], {}]) {
    const n = normalizeGame(bad)
    assert.equal(n.partner, null)
    assert.deepEqual(n.dex, {})
  }
  assert.equal(normalizeGame({ partner: { region: 'nowhere', index: 9, xp: 5 } }).partner, null)
})

test('a running timer from an old build keeps its end time; a session started now records its length', () => {
  assert.equal(totalMsFor('focus', { focusMinutes: 45 }), 45 * 60000)
  assert.equal(totalMsFor('short', { focusMinutes: 45 }), 5 * 60000)
  assert.equal(totalMsFor('long', {}), 15 * 60000)
})

test('an older cloud save is filled with defaults for fields it predates', () => {
  const cloud = { partner: { region: 'kanto', index: 0, xp: 800 }, companion: null, mastered: ['kanto-0'], dex: { 1: true, 2: true, 3: true }, tasks: [], streak: { current: 1, best: 1, last: null }, daily: { day: null, sessions: 0, claimed: false }, settings: { sound: true }, log: [{ t: 1, kind: 'focus', minutes: 25 }] }
  const adopted = adoptFromCloud(cloud)
  assert.deepEqual(Object.keys(adopted).sort(), [...SYNC_KEYS].sort())
  assert.equal(adopted.partner.xp, 800)
  assert.equal(adopted.settings.focusMinutes, 25)
  assert.equal(adopted.settings.dailyGoal, 4)
  assert.deepEqual(adopted.roster, {})
  assert.equal(adopted.timer, undefined, 'the device timer is never taken from the cloud')
  assert.equal(adopted.outbox, undefined)
})

test('a newer cloud save keeps the settings and roster it holds', () => {
  const cloud = { ...initialGame(), partner: { region: 'kanto', index: 0, xp: 5 }, roster: { 'johto-0': 900 }, settings: { sound: true, notify: false, focusMinutes: 40, dailyGoal: 6 } }
  const adopted = adoptFromCloud(cloud)
  assert.equal(adopted.settings.focusMinutes, 40)
  assert.equal(adopted.settings.dailyGoal, 6)
  assert.equal(adopted.settings.notify, false)
  assert.equal(adopted.roster['johto-0'], 900)
})

test('the new settings and the roster travel through the cloud save', () => {
  for (const key of ['roster', 'settings']) assert.ok(SYNC_KEYS.includes(key))
  const local = { ...normalizeGame(v4()), settings: { sound: true, notify: true, focusMinutes: 50, dailyGoal: 7 }, roster: { 'kanto-1': 700 } }
  const payload = Object.fromEntries(SYNC_KEYS.map((k) => [k, local[k]]))
  const stored = mergeSave(null, payload, false)
  assert.equal(stored.ok, true)
  assert.equal(stored.data.settings.focusMinutes, 50)
  assert.equal(stored.data.settings.dailyGoal, 7)
  assert.deepEqual(stored.data.roster, { 'kanto-1': 700 })
})

test('conflict score counts roster progress, so switching partner cannot look like losing progress', () => {
  const server = { partner: { region: 'kanto', index: 1, xp: 700 }, mastered: [], dex: { 4: true }, log: [] }
  const local = { partner: { region: 'johto', index: 0, xp: 40 }, roster: { 'kanto-1': 700 }, mastered: [], dex: { 4: true, 152: true }, log: [] }
  assert.ok(progressScore(local) > progressScore(server))
})

// ---- server write rules ----
test('a blank save cannot replace a played one by accident', () => {
  const current = { partner: { region: 'kanto', index: 0, xp: 900 }, dex: { 1: true } }
  const blank = normalizeGame(null)
  const refused = mergeSave(current, { ...blank }, false)
  assert.equal(refused.ok, false)
  assert.equal(refused.error, 'would_erase')
  assert.equal(mergeSave(current, { ...blank }, true).ok, true, 'Reset app is the one deliberate exception')
  assert.equal(mergeSave(null, { ...blank }, false).ok, true, 'a first save may be empty')
})

test('fields an older app does not send are kept by the server', () => {
  const current = { partner: { region: 'kanto', index: 0, xp: 900 }, roster: { 'johto-0': 400 }, settings: { focusMinutes: 40 } }
  const fromOldApp = { partner: { region: 'kanto', index: 0, xp: 950 }, settings: { sound: true } }
  const merged = mergeSave(current, fromOldApp, false)
  assert.equal(merged.ok, true)
  assert.deepEqual(merged.data.roster, { 'johto-0': 400 })
  assert.equal(merged.data.partner.xp, 950)
})

test('the profile picture is kept only if it is a real species, else it falls back to the partner', () => {
  assert.equal(normalizeGame({ ...v4(), settings: { avatar: 25 } }).settings.avatar, 25)
  assert.equal(normalizeGame({ ...v4(), settings: { avatar: 999999 } }).settings.avatar, null)
  assert.equal(normalizeGame(v4()).settings.avatar, null)
  assert.equal(adoptFromCloud({ partner: null, settings: { avatar: 10072 } }).settings.avatar, 10072)
})

test('auto break settings default off and are clamped; the cycle counter survives loading', () => {
  const n = normalizeGame({ ...v4(), settings: { longBreakEvery: 99, autoBreak: 1 }, timer: { mode: 'focus', running: false, endsAt: 0, left: 1500000, total: 1500000, cycle: 3 } })
  assert.equal(n.settings.longBreakEvery, 8)
  assert.equal(n.settings.autoBreak, true)
  assert.equal(n.timer.cycle, 3)
  const d = normalizeGame(v4())
  assert.equal(d.settings.autoBreak, false)
  assert.equal(d.settings.longBreakEvery, 4)
  assert.equal(d.timer.cycle, 0)
})

test('a server-side Pok�mon reset wins over local Pok�mon progress but keeps local history', async () => {
  const { pokemonResetFrom } = await import('../src/logic/save.js')
  const local = { ...normalizeGame(v4()), settings: { ...normalizeGame(v4()).settings, avatar: 25, focusMinutes: 40 } }
  const cloud = { ...local, partner: null, companion: null, mastered: [], roster: {}, dex: {}, settings: { sound: true }, pokemonEpoch: 1 }
  const r = pokemonResetFrom(local, cloud)
  assert.equal(r.partner, null)
  assert.deepEqual(r.dex, {})
  assert.deepEqual(r.mastered, [])
  assert.equal(r.companion, null)
  assert.equal(r.settings.avatar, null)
  assert.equal(r.settings.focusMinutes, 40, 'other settings stay as on this device')
  assert.equal(r.pokemonEpoch, 1)
  for (const k of ['log', 'streak', 'daily', 'tasks']) assert.equal(k in r, false, `${k} is never touched`)
  assert.equal(pokemonResetFrom({ ...local, pokemonEpoch: 1 }, cloud), null, 'applied once only')
  assert.equal(pokemonResetFrom(local, { ...cloud, pokemonEpoch: 0 }), null)
  assert.equal(normalizeGame(v4()).pokemonEpoch, 0)
})

test('the alarm setting defaults to on for old saves and keeps an explicit off', () => {
  assert.equal(normalizeGame(v4()).settings.alarm, true)
  assert.equal(normalizeGame({ ...v4(), settings: { alarm: false } }).settings.alarm, false)
})

test('alarm details: defaults for old saves, out-of-range values snap to the allowed ones', async () => {
  const { normalizeAlarm, ALARM_DEFAULTS } = await import('../src/logic/alarmSettings.js')
  const d = normalizeGame(v4()).settings
  for (const [k, v] of Object.entries(ALARM_DEFAULTS)) assert.equal(d[k], v, k)
  assert.deepEqual(normalizeAlarm({ alarmVolume: 0.6, alarmRingSec: 5000, alarmVibrate: false, alarmRamp: 1 }), { alarm: true, alarmVolume: 0.5, alarmVibrate: false, alarmRingSec: 120, alarmRamp: true, alarmTone: 'classic' })
  assert.equal(normalizeAlarm({ alarmVolume: 'loud' }).alarmVolume, 1)
})

test('a current-version save missing newer settings gets their defaults on load, and nothing else changes', () => {
  const saved = normalizeGame(v4())
  delete saved.settings.alarm
  delete saved.settings.alarmVolume
  delete saved.settings.alarmRingSec
  delete saved.settings.longBreakEvery
  const loaded = normalizeGame(saved)
  assert.equal(loaded.settings.alarm, true)
  assert.equal(loaded.settings.alarmVolume, 1)
  assert.equal(loaded.settings.alarmRingSec, 60)
  assert.equal(loaded.settings.longBreakEvery, 4)
  assert.deepEqual(loaded.partner, saved.partner)
  assert.deepEqual(loaded.log, saved.log)
  assert.deepEqual(loaded.dex, saved.dex)
})

test('a full wipe in the cloud replaces the whole game once and drops the upload queue', async () => {
  const { wipeFrom } = await import('../src/logic/save.js')
  const local = { ...normalizeGame(v4()), outbox: [{ id: 'x', minutes: 25 }], log: [{ t: 1, kind: 'focus', minutes: 25 }], wipeEpoch: 0 }
  const cloud = { partner: null, dex: {}, log: [], tasks: [], settings: { sound: false }, pokemonEpoch: 2, wipeEpoch: 1 }
  const w = wipeFrom(local, cloud)
  assert.equal(w.partner, null)
  assert.deepEqual(w.log, [])
  assert.deepEqual(w.outbox, [])
  assert.equal(w.settings.sound, false)
  assert.equal(w.wipeEpoch, 1)
  assert.equal(wipeFrom({ ...local, wipeEpoch: 1 }, cloud), null, 'applied once only')
  assert.equal(normalizeGame(v4()).wipeEpoch, 0)
})

test('a Pokédex line with lost EXP comes back at its furthest registered form, never lower and only once', async () => {
  const { repairRoster } = await import('../src/logic/save.js')
  const { getLine, levelFor, stageFor } = await import('../src/data/pokemon.js')
  const squirtle = getLine('kanto', 2)
  // Squirtle and Wartortle registered, no EXP on file: back at exactly Wartortle's level
  const lost = { partner: { region: 'kanto', index: 1, xp: 600 }, roster: {}, mastered: [], dex: { 4: true, 7: true, 8: true } }
  const fixed = repairRoster(lost)
  assert.equal(stageFor(levelFor(fixed['kanto-2']), squirtle), 1)
  assert.equal(stageFor(levelFor(fixed['kanto-2'] - 1), squirtle), 0, 'the least EXP that reaches Wartortle, no more')
  assert.equal(fixed['kanto-1'], undefined, 'the partner keeps its own EXP')
  assert.deepEqual(repairRoster({ ...lost, roster: fixed }), fixed, 'running it again changes nothing')
  // EXP above the forms is never lowered; a starter registered alone needs nothing
  assert.equal(repairRoster({ ...lost, roster: { 'kanto-2': 5000 } })['kanto-2'], 5000)
  assert.equal(repairRoster({ ...lost, dex: { 7: true } })['kanto-2'], 0)
  // and loading a save applies it
  assert.equal(normalizeGame({ ...v4(), ...lost }).roster['kanto-2'], fixed['kanto-2'])
})

test('achievements, the equipped frame and a parked focus session: additive, cleaned, idempotent', () => {
  const fresh = normalizeGame({})
  assert.equal(fresh.achievements, null, 'never counted yet: the first count after an update is silent')
  assert.equal(fresh.settings.frame, null)
  assert.equal(fresh.timer.parked, null)
  assert.ok(SYNC_KEYS.includes('achievements'), 'achievements travel with the cloud save')

  const saved = normalizeGame({
    settings: { frame: 'gold-marathon' },
    achievements: { marathon: 4, bogus: 2 },
    timer: { mode: 'short', running: false, left: 60000, total: 300000, parked: { left: 754000, total: 1500000, startedAt: 42 } },
  })
  assert.equal(saved.settings.frame, 'gold-marathon')
  assert.equal(saved.achievements.marathon, 4)
  assert.equal('bogus' in saved.achievements, false)
  assert.deepEqual(saved.timer.parked, { left: 754000, total: 1500000, startedAt: 42 })
  assert.deepEqual(normalizeGame(saved), saved, 'normalising twice changes nothing')

  assert.equal(normalizeGame({ settings: { frame: 'made-up' } }).settings.frame, null, 'unknown frames fall back to Classic')
  assert.equal(normalizeGame({ settings: { frame: 'classic' } }).settings.frame, null)
  assert.equal(normalizeGame({ timer: { mode: 'short', parked: { left: -1, total: 10 } } }).timer.parked, null, 'a broken parked session is dropped')
  assert.equal(adoptFromCloud({ achievements: { collector: 1 } }).achievements.collector, 1)
})

test('two devices that both played: nothing either earned is lost', () => {
  const phone = { partner: { region: 'kanto', index: 0, xp: 500 }, dex: { 1: true }, log: [{ t: 1, kind: 'focus', minutes: 25 }], roster: { 'kanto-3': 100 }, tasks: [{ id: 'a', title: 'x', done: true, rewarded: false }], streak: { current: 2, best: 2, last: '2026-12-09' } }
  const web = { partner: { region: 'kanto', index: 0, xp: 800 }, dex: { 2: true }, log: [{ t: 1, kind: 'focus', minutes: 25 }, { t: 2, kind: 'task' }], roster: { 'kanto-3': 300 }, tasks: [], streak: { current: 3, best: 3, last: '2026-12-10' } }
  const m = mergeConflict(phone, web)
  assert.equal(m.partner.xp, 800)
  assert.deepEqual(Object.keys(m.dex).sort(), ['1', '2'])
  assert.equal(m.log.length, 2) // the shared event is counted once
  assert.equal(m.roster['kanto-3'], 300)
  assert.equal(m.tasks.length, 1) // this device's hand-edited list stands
  assert.equal(m.streak.last, '2026-12-10')
})

test('merging is repeatable', () => {
  const a = { partner: { region: 'kanto', index: 0, xp: 5 }, dex: { 1: true }, log: [{ t: 1, kind: 'focus' }] }
  const b = { partner: { region: 'kanto', index: 0, xp: 9 }, dex: { 2: true }, log: [{ t: 2, kind: 'focus' }] }
  const once = mergeConflict(a, b)
  assert.deepEqual(mergeConflict(once, b), once)
  assert.deepEqual(mergeConflict(once, a), once)
})

test('a reported save revision is fetched only when it is newer than the one this device synced', async () => {
  const { newerSaveRev } = await import('../src/logic/save.js')
  assert.equal(newerSaveRev(5, 4), true)
  assert.equal(newerSaveRev(3, null), true) // nothing synced here yet
  assert.equal(newerSaveRev(4, 4), false) // this device's own push
  assert.equal(newerSaveRev(3, 4), false) // an older reply, overtaken by this device's push
  assert.equal(newerSaveRev(null, 4), false) // no save yet, or an older server that sends none
  assert.equal(newerSaveRev(undefined, null), false)
})
