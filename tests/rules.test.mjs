import test from 'node:test'
import assert from 'node:assert/strict'
import {
  sessionReward, advance, megaStatus, canMoveOn, switchPartner, addTaskTo, toggleTaskIn, tasksFull, openTasks, countSession, lineKeyOf, lineStanding,
} from '../src/logic/rules.js'
import { initialGame } from '../src/logic/save.js'
import { focusXp, streakBonus, clampModeMinutes, clampDailyGoal, getLine, levelFor, stageFor, XP_PER_LEVEL, MAX_ACTIVE_TASKS } from '../src/data/pokemon.js'

test('one EXP per focus minute: 1, 5, 25 and 60 minutes', () => {
  assert.deepEqual([1, 5, 25, 60].map(focusXp), [1, 5, 25, 60])
  for (const m of [1, 5, 25, 60]) assert.equal(sessionReward(m, 0).total, m)
})

test('a 25-minute session still pays 25 EXP, plus the streak bonus as before', () => {
  assert.equal(sessionReward(25, 0).total, 25)
  assert.equal(sessionReward(25, 1).total, 25)
  assert.equal(sessionReward(25, 3).total, 28)
  assert.equal(sessionReward(25, 99).total, 35) // bonus capped at +10
})

test('short sessions earn plain minutes only, so the streak bonus cannot be farmed', () => {
  assert.equal(streakBonus(24, 10), 0)
  assert.equal(sessionReward(5, 10).total, 5)
  assert.equal(sessionReward(60, 10).total, 70)
})

test('focus length and daily goal are clamped', () => {
  assert.deepEqual([0, -5, 1, 25, 60, 61, 999, NaN, '30'].map((n) => clampModeMinutes('focus', n)), [1, 1, 1, 25, 60, 60, 60, 25, 30])
  assert.deepEqual([0, 5, 31, 'x'].map((n) => clampModeMinutes('short', n)), [1, 5, 30, 5])
  assert.deepEqual([0, 15, 61, 'x'].map((n) => clampModeMinutes('long', n)), [1, 15, 60, 15])
  assert.deepEqual([0, 1, 4, 12, 40].map(clampDailyGoal), [1, 1, 4, 12, 12])
})

test('advance: levels, evolution forms and mastery are reported once', () => {
  const p = { region: 'kanto', index: 1, xp: 4 * XP_PER_LEVEL } // Lv5 starts at xp 200
  const r = advance({ ...p, xp: 4 * XP_PER_LEVEL - 1 }, 1)
  assert.equal(r.levelAfter, 5)
  assert.equal(r.evolved, true)
  assert.deepEqual(r.newForms, [5])
  const again = advance({ ...p, xp: r.xp }, 1) // already Lv5: nothing new
  assert.equal(again.evolved, false)
  assert.deepEqual(again.newForms, [])
  const master = advance({ region: 'kanto', index: 1, xp: 15 * XP_PER_LEVEL - 1 }, 1)
  assert.equal(master.becameMaster, true)
  assert.equal(advance({ region: 'kanto', index: 1, xp: master.xp }, 5).becameMaster, false)
})

test('advance: Mega Evolution only at Lv32 and only once', () => {
  const venusaur = { region: 'kanto', index: 0, xp: 31 * XP_PER_LEVEL - 1 }
  const r = advance(venusaur, 1)
  assert.equal(r.megaEvolved, true)
  assert.deepEqual(r.newForms, [10033])
  assert.equal(advance({ ...venusaur, xp: r.xp }, 50).megaEvolved, false)
  // a species without a Mega form passes Lv32 with nothing happening
  const dratini = { region: 'dragons', index: 0, xp: 31 * XP_PER_LEVEL - 1 }
  assert.equal(advance(dratini, 1).megaEvolved, false)
  assert.deepEqual(advance(dratini, 1).newForms, [])
})

test('advance: a lone-evolved partner (Gallade) never evolves normally, and Mega Evolves at Lv32', () => {
  const gallade = { region: 'mystic', index: 3 }
  const early = advance({ ...gallade, xp: 0 }, 100)
  assert.equal(early.levelAfter, 3)
  assert.equal(early.evolved, false)
  assert.equal(early.stageAfter, 0)
  assert.deepEqual(early.newForms, [])
  const master = advance({ ...gallade, xp: 15 * XP_PER_LEVEL - 1 }, 1)
  assert.equal(master.becameMaster, true)
  const mega = advance({ ...gallade, xp: 31 * XP_PER_LEVEL - 1 }, 1)
  assert.equal(mega.megaEvolved, true)
  assert.deepEqual(mega.newForms, [10068])
  assert.equal(mega.stageAfter, 1)
  // no normal evolutions to finish: a fresh Gallade can already hand over to a new partner
  assert.equal(canMoveOn({ ...gallade, xp: 0 }), true)
})

test('canMoveOn once the last normal evolution is reached', () => {
  assert.equal(canMoveOn(null), false)
  assert.equal(canMoveOn({ region: 'kanto', index: 0, xp: 10 * XP_PER_LEVEL }), false) // Lv11
  assert.equal(canMoveOn({ region: 'kanto', index: 0, xp: 11 * XP_PER_LEVEL }), true) // Lv12
  assert.equal(canMoveOn({ region: 'special', index: 1, xp: 9 * XP_PER_LEVEL }), true) // two-stage line, Lv10
  assert.equal(canMoveOn({ region: 'special', index: 1, xp: 8 * XP_PER_LEVEL }), false)
})

test('switching partner files the old one away and keeps the Pokédex', () => {
  const s = { ...initialGame(), partner: { region: 'kanto', index: 1, xp: 600 }, dex: { 4: true, 5: true, 6: true }, mastered: [] }
  const next = switchPartner(s, 'johto', 2)
  assert.deepEqual(next.partner, { region: 'johto', index: 2, xp: 0 })
  assert.equal(next.roster['kanto-1'], 600)
  assert.deepEqual(Object.keys(next.dex).map(Number).sort((a, b) => a - b), [4, 5, 6, 158])
})

test('going back to a raised partner resumes its EXP and awards nothing', () => {
  let s = { ...initialGame(), partner: { region: 'kanto', index: 1, xp: 600 }, dex: { 4: true, 5: true, 6: true }, mastered: [] }
  s = { ...s, ...switchPartner(s, 'johto', 2) }
  s = { ...s, partner: { ...s.partner, xp: 120 } }
  s = { ...s, ...switchPartner(s, 'kanto', 1) }
  assert.deepEqual(s.partner, { region: 'kanto', index: 1, xp: 600 })
  assert.equal(s.roster['johto-2'], 120)
  assert.equal(s.roster['kanto-1'], undefined, 'the active partner is not also in the roster')
  assert.equal(s.mastered.length, 0, 'no mastery is granted by switching')
  // and switching to the same partner twice in a row never lowers anything
  const twice = switchPartner({ ...s, ...{} }, 'kanto', 1)
  assert.equal(twice.partner.xp, 600)
})

test('a partner raised before the roster existed resumes at the point it counted as mastered', () => {
  const s = { ...initialGame(), partner: { region: 'johto', index: 0, xp: 5 }, mastered: ['kanto-0'], dex: { 1: true, 2: true, 3: true } }
  const next = switchPartner(s, 'kanto', 0)
  assert.equal(next.partner.xp, 15 * XP_PER_LEVEL) // Lv16
  assert.equal(lineKeyOf(next.partner), 'kanto-0')
  assert.equal(s.mastered.includes('kanto-0'), true)
})

test('at most five new tasks per day; nothing existing is touched', () => {
  let tasks = [{ id: 'old', title: 'from before', done: false, rewarded: false }]
  let added = 0
  for (let i = 0; i < MAX_ACTIVE_TASKS; i++) {
    const r = addTaskTo(tasks, `task ${i}`, `id${i}`, added)
    assert.equal(r.ok, true)
    tasks = r.tasks
    added++
  }
  assert.equal(tasksFull(added), true)
  const refused = addTaskTo(tasks, 'one more', 'x', added)
  assert.deepEqual([refused.ok, refused.reason], [false, 'full'])
  assert.equal(refused.tasks, tasks, 'the list is returned unchanged')
  assert.equal(addTaskTo(tasks, '   ', 'y', added).reason, 'empty')
  // finishing or deleting tasks changes the list, not today's count, so no slot comes back
  const { tasks: after } = toggleTaskIn(tasks, 'id0')
  assert.equal(addTaskTo(after.filter((t) => t.id !== 'id1'), 'six', 'id5', added).ok, false)
  // a new day starts the count again (countSession drops the counter) and old tasks stay
  const fresh = countSession({ day: '2026-10-23', sessions: 1, claimed: false, tasksAdded: 5 }, '2026-10-24', 4)
  assert.equal(fresh.daily.tasksAdded ?? 0, 0)
  assert.equal(addTaskTo(tasks, 'tomorrow', 'id6', fresh.daily.tasksAdded ?? 0).ok, true)
  // a session on the same day keeps the counter
  assert.equal(countSession({ day: '2026-10-23', sessions: 0, claimed: false, tasksAdded: 3 }, '2026-10-23', 4).daily.tasksAdded, 3)
})
test('a task pays once: re-checking a finished task is not rewarded again', () => {
  const t0 = [{ id: 'a', title: 't', done: false, rewarded: false }]
  const first = toggleTaskIn(t0, 'a')
  assert.equal(first.reward, true)
  const off = toggleTaskIn(first.tasks, 'a')
  assert.equal(off.reward, false)
  const on = toggleTaskIn(off.tasks, 'a')
  assert.equal(on.reward, false)
  assert.equal(on.tasks[0].rewarded, true)
})

test('daily goal counts once per session and resets on a new day', () => {
  const d0 = { day: null, sessions: 0, claimed: false }
  const a = countSession(d0, '2026-10-22', 2)
  assert.deepEqual([a.daily.sessions, a.completesQuest], [1, false])
  const b = countSession(a.daily, '2026-10-22', 2)
  assert.deepEqual([b.daily.sessions, b.completesQuest, b.daily.claimed], [2, true, true])
  const c = countSession(b.daily, '2026-10-22', 2) // past the goal: the quest is not claimed twice
  assert.deepEqual([c.daily.sessions, c.completesQuest], [3, false])
  const next = countSession(c.daily, '2026-10-23', 2) // new calendar day
  assert.deepEqual([next.daily.sessions, next.daily.claimed], [1, false])
  // a goal raised after being met does not pay again
  assert.equal(countSession(b.daily, '2026-10-22', 5).completesQuest, false)
})

test('every line resolves for the chooser: getLine matches lineKeyOf', () => {
  const l = getLine('mystic', 1)
  assert.equal(lineKeyOf({ region: l.region, index: l.index }), l.key)
})

// ---- dev test mode support (the real rules must stay exactly as they were) ----
test('the task cap is only lifted when a caller passes another limit', () => {
  let tasks = []
  for (let i = 0; i < MAX_ACTIVE_TASKS; i++) tasks = addTaskTo(tasks, `t${i}`, `id${i}`, i).tasks
  assert.equal(addTaskTo(tasks, 'x', 'x', MAX_ACTIVE_TASKS).reason, 'full', 'default is still five')
  const more = addTaskTo(tasks, 'x', 'x', MAX_ACTIVE_TASKS, Infinity)
  assert.equal(more.ok, true)
  assert.equal(tasksFull(MAX_ACTIVE_TASKS + 1, Infinity), false)
})

test('megaStatus reports the real Mega rules', () => {
  assert.equal(megaStatus(null).capable, false)
  assert.equal(megaStatus({ region: 'unova', index: 2, xp: 99999 }).capable, false) // Oshawott line has no Mega
  const at = (xp) => megaStatus({ region: 'hoenn', index: 2, xp }) // Mudkip line -> Mega Swampert
  assert.deepEqual([at(0).capable, at(0).atFinalForm, at(0).active], [true, false, false])
  assert.deepEqual([at(11 * XP_PER_LEVEL).atFinalForm, at(11 * XP_PER_LEVEL).active], [true, false]) // Lv12
  assert.equal(at(11 * XP_PER_LEVEL).expToGo, 20 * XP_PER_LEVEL)
  assert.equal(at(30 * XP_PER_LEVEL).active, false) // Lv31
  assert.deepEqual([at(31 * XP_PER_LEVEL).active, at(31 * XP_PER_LEVEL).expToGo], [true, 0]) // Lv32
})

test('100 EXP per task walks a Mega-capable partner through every real milestone', () => {
  let partner = { region: 'hoenn', index: 2, xp: 0 }
  const seen = { evolved: [], master: null, mega: null }
  const dex = { 258: true } // the starter form is registered when the partner is chosen (switchPartner)
  for (let task = 1; task <= 16; task++) {
    const r = advance(partner, 100)
    partner = { ...partner, xp: r.xp }
    r.newForms.forEach((id) => (dex[id] = true))
    if (r.evolved) seen.evolved.push([r.levelAfter, r.line.names[r.stageAfter]])
    if (r.becameMaster) seen.master = r.levelAfter
    if (r.megaEvolved) seen.mega = r.levelAfter
  }
  assert.equal(levelFor(partner.xp), 33) // 1600 EXP
  assert.deepEqual(seen.evolved.map(([, n]) => n), ['Marshtomp', 'Swampert', 'Mega Swampert'])
  assert.equal(seen.master >= 16 && seen.master <= 17, true)
  assert.equal(seen.mega >= 32, true)
  assert.equal(dex[258] && dex[259] && dex[260] && dex[10064], true, 'every form, Mega last, is registered')
})


test('daily goal anti-cheat: the goal is locked for the day, changes apply tomorrow', () => {
  const D = '2026-10-29'
  let r = countSession({ day: null, sessions: 0, claimed: false }, D, 1, 25) // goal 1 met
  assert.equal(r.completesQuest, true)
  // raise the goal to 2 and finish another session the same day: no second reward
  r = countSession(r.daily, D, 2, 25)
  assert.equal(r.completesQuest, false)
  assert.equal(r.daily.goal, 1, 'today is still judged by the goal it started with')
  r = countSession(r.daily, D, 3, 25)
  assert.equal(r.completesQuest, false)
  // lowering the goal mid-day doesn't finish it early either
  let low = countSession({ day: null, sessions: 0, claimed: false }, D, 4, 25)
  low = countSession(low.daily, D, 1, 25)
  assert.equal(low.completesQuest, false, 'still needs 4 today')
  // the next day uses the new setting
  const next = countSession(r.daily, '2026-10-30', 3, 25)
  assert.equal(next.daily.goal, 3)
})

test('daily goal reward: half an EXP per focus minute that day', () => {
  const D = '2026-10-29'
  let r = { daily: { day: null, sessions: 0, claimed: false } }
  for (let i = 0; i < 4; i++) r = countSession(r.daily, D, 4, 25)
  assert.equal(r.questXp, 50, '4 × 25 min = 100 min → 50 EXP, as before')
  const tiny = countSession({ day: null, sessions: 0, claimed: false }, D, 1, 1)
  assert.equal(tiny.questXp, 1, 'a goal met with a 1-minute session is worth almost nothing')
  let big = { daily: { day: null, sessions: 0, claimed: false } }
  for (let i = 0; i < 4; i++) big = countSession(big.daily, D, 4, 60)
  assert.equal(big.questXp, 120, 'four hours → 120 EXP')
  assert.equal(big.daily.reward, 120)
})

test('training a line set aside: it earns the EXP from then on, at its own level, and the old partner keeps its level', () => {
  const charizard = getLine('kanto', 1)
  const newest = getLine('johto', 2)
  let s = { ...initialGame(), partner: { region: 'johto', index: 2, xp: 40 }, roster: { 'kanto-1': 600 }, dex: { 4: true, 5: true, 6: true, 158: true } }
  assert.deepEqual(lineStanding(s, charizard), { xp: 600, level: levelFor(600), name: charizard.names[stageFor(levelFor(600), charizard)] })
  s = { ...s, ...switchPartner(s, 'kanto', 1) }
  s = { ...s, partner: { ...s.partner, xp: advance(s.partner, 25).xp } }
  assert.equal(lineStanding(s, charizard).xp, 625)
  assert.equal(lineStanding(s, newest).xp, 40, 'the old partner got nothing and lost nothing')
})

test('one new starter per fully evolved line: going back to a finished partner never unlocks another', async () => {
  const { newStartersLeft } = await import('../src/logic/rules.js')
  const FINAL = 11 * XP_PER_LEVEL // Lv12: kanto lines' last normal form
  let s = { ...initialGame() }
  assert.equal(newStartersLeft(s), 1, 'the first partner is free')
  s = { ...s, partner: { region: 'kanto', index: 1, xp: 0 } }
  assert.equal(newStartersLeft(s), 0, 'one line started, none finished')
  s = { ...s, partner: { ...s.partner, xp: FINAL } }
  assert.equal(newStartersLeft(s), 1, 'Charizard fully evolved: one new starter earned')
  s = { ...s, ...switchPartner(s, 'johto', 1) }
  assert.equal(newStartersLeft(s), 0, 'spent on the new starter')
  s = { ...s, ...switchPartner(s, 'kanto', 1) } // Train Charizard again: fully evolved, but nothing new is earned
  assert.equal(newStartersLeft(s), 0, 'back on Charizard: still none')
  s = { ...s, roster: { ...s.roster, 'johto-1': FINAL } }
  assert.equal(newStartersLeft(s), 1, 'the second line fully evolved: one more')
})

test('a line already in the Pokédex counts as started even if its saved EXP is missing', async () => {
  const { newStartersLeft, startedLines } = await import('../src/logic/rules.js')
  const FINAL = 11 * XP_PER_LEVEL
  // Charmander and Bulbasaur finished, Squirtle registered but its EXP lost: no free starter for Squirtle
  const s = { ...initialGame(), partner: { region: 'kanto', index: 1, xp: FINAL }, roster: { 'kanto-0': FINAL }, mastered: [], dex: { 1: true, 4: true, 7: true, 8: true } }
  assert.ok(startedLines(s).has('kanto-2'))
  assert.equal(newStartersLeft(s), 0)
})
