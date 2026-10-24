import test from 'node:test'
import assert from 'node:assert/strict'
import { normalizeGame, adoptFromCloud, initialGame, progressScore, SYNC_KEYS, totalMsFor } from '../src/logic/save.js'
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
  assert.deepEqual(next.roster, {})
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
