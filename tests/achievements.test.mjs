import test from 'node:test'
import assert from 'node:assert/strict'
import {
  achievementStats, phasesFor, progressOf, mergePhases, newlyReached, unlockedFrameIds, frameUnlocked, sanitizePhases,
} from '../src/logic/achievements.js'
import { ACHIEVEMENTS, achievementById } from '../src/data/achievements.js'
import { XP_PER_LEVEL } from '../src/data/pokemon.js'

const MIN = 60000
const DAY = 86400000
const NOW = Date.UTC(2026, 11, 3, 8) // Thu 3 Dec 2026, 13:30 IST
const focus = (daysAgo, minutes = 25) => ({ t: NOW - daysAgo * DAY, kind: 'focus', minutes })

test('the catalogue: ten achievements, four rising phases each, a unique frame each, in tier order', () => {
  assert.equal(ACHIEVEMENTS.length, 10)
  const order = ['bronze', 'silver', 'gold', 'epic', 'shiny']
  let last = 0
  for (const a of ACHIEVEMENTS) {
    assert.equal(a.phases.length, 4, a.id)
    for (let i = 1; i < 4; i++) assert.ok(a.phases[i] > a.phases[i - 1], `${a.id} phases rise`)
    assert.ok(order.indexOf(a.tier) >= last, `${a.id} keeps tier order`)
    last = order.indexOf(a.tier)
    assert.equal(typeof a.goal(a.phases[0]), 'string')
    assert.equal(typeof a.show(0), 'string')
  }
  assert.equal(new Set(ACHIEVEMENTS.map((a) => a.frame.id)).size, 10)
  assert.equal(achievementById('marathon').tier, 'gold')
})

test('stats come from the log, the Pokédex and the raised lines', () => {
  const log = [
    focus(0, 60), focus(1, 50), focus(2, 25), focus(2, 25), // 3 days in a row, 160 min, 2 deep sessions
    { t: NOW, kind: 'task' }, { t: NOW, kind: 'task' }, { t: NOW, kind: 'quit' },
  ]
  const stats = achievementStats({
    log,
    dex: { 7: true, 8: true, 9: true, 10036: true }, // Squirtle line + Mega Blastoise
    roster: { 'kanto-0': 11 * XP_PER_LEVEL, 'johto-0': 3 * XP_PER_LEVEL }, // Venusaur line at Lv12 (fully evolved), Chikorita at Lv4
    partner: { region: 'kanto', index: 2, xp: 31 * XP_PER_LEVEL }, // Blastoise line at Lv32
    mastered: ['kanto-2'],
  }, NOW)
  assert.deepEqual(stats, {
    activeDays: 3,
    tasksDone: 2,
    dexForms: 4,
    megaForms: 1,
    bestStreak: 3,
    focusHours: 160 / 60,
    deepSessions: 2,
    linesEvolved: 2, // kanto-2 (partner + mastered, counted once) and kanto-0
    bestWeek: 160,
  })
  const phases = phasesFor(stats)
  assert.equal(phases['showing-up'], 1) // 3 days
  assert.equal(phases.unbroken, 1) // 3-day streak
  assert.equal(phases['deep-diver'], 1)
  assert.equal(phases['evolution-master'], 1)
  assert.equal(phases['mega-master'], 1)
  assert.equal(phases['league-climber'], 1) // 160 min ≥ Silver (150)
  assert.equal(phases.marathon, 0)
})

test('an empty game has no progress and only the Classic frame', () => {
  const phases = phasesFor(achievementStats({}, NOW))
  assert.ok(Object.values(phases).every((n) => n === 0))
  assert.deepEqual(unlockedFrameIds(phases), ['classic'])
})

test('progress within a phase, and a complete achievement', () => {
  const marathon = achievementById('marathon') // 10 · 25 · 50 · 100 hours
  assert.deepEqual(progressOf(marathon, 0), { phase: 0, next: 10, fraction: 0, complete: false })
  assert.deepEqual(progressOf(marathon, 17.5), { phase: 1, next: 25, fraction: 0.5, complete: false })
  assert.deepEqual(progressOf(marathon, 120), { phase: 4, next: null, fraction: 1, complete: true })
})

test('phases never go down, and what went up is reported once, completion flagged', () => {
  const stored = { marathon: 3, 'task-slayer': 4 }
  const merged = mergePhases(stored, { marathon: 4, 'task-slayer': 1, collector: 2 })
  assert.equal(merged.marathon, 4)
  assert.equal(merged['task-slayer'], 4, 'trimmed log entries cannot take a phase away')
  assert.equal(merged.collector, 2)
  assert.deepEqual(newlyReached(mergePhases(stored, {}), merged), [
    { id: 'collector', phase: 2, complete: false },
    { id: 'marathon', phase: 4, complete: true },
  ])
  assert.deepEqual(newlyReached(merged, merged), [])
})

test('completed achievements unlock their frames', () => {
  const phases = { 'task-slayer': 4, marathon: 4, collector: 3 }
  assert.deepEqual(unlockedFrameIds(phases), ['classic', 'bronze-slayer', 'gold-marathon'])
  assert.equal(frameUnlocked(phases, 'gold-marathon'), true)
  assert.equal(frameUnlocked(phases, 'silver-collector'), false)
  assert.equal(frameUnlocked(phases, 'classic'), true)
})

test('stored phases from any save are cleaned: known ids, whole numbers, in range; null stays null', () => {
  assert.equal(sanitizePhases(null), null)
  assert.equal(sanitizePhases(undefined), null)
  assert.equal(sanitizePhases([1, 2]), null)
  const clean = sanitizePhases({ marathon: 9, collector: '2', unbroken: -3, 'deep-diver': 1.7, bogus: 4 })
  assert.equal(clean.marathon, 4)
  assert.equal(clean.collector, 2)
  assert.equal(clean.unbroken, 0)
  assert.equal(clean['deep-diver'], 1)
  assert.equal('bogus' in clean, false)
  assert.equal(Object.keys(clean).length, ACHIEVEMENTS.length)
  assert.deepEqual(sanitizePhases(clean), clean, 'running it twice changes nothing')
})
