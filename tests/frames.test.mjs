import test from 'node:test'
import assert from 'node:assert/strict'
import { FRAMES, TIERS, TIER_ORDER, CLASSIC, frameById, isFrameId } from '../src/data/frames.js'
import { ACHIEVEMENTS } from '../src/data/achievements.js'
import { layersFor, movesFor } from '../src/logic/frameLook.js'

test('Classic first, then one frame per achievement, each with the achievement tier and crest', () => {
  assert.equal(FRAMES[0], CLASSIC)
  assert.equal(FRAMES.length, ACHIEVEMENTS.length + 1)
  for (const a of ACHIEVEMENTS) {
    const f = frameById(a.frame.id)
    assert.ok(f, a.frame.id)
    assert.deepEqual([f.tier, f.icon, f.achievement, f.name], [a.tier, a.icon, a.id, a.frame.name])
  }
  assert.equal(new Set(FRAMES.map((f) => f.id)).size, FRAMES.length, 'ids are unique')
  for (const f of FRAMES) assert.match(f.id, /^[a-z0-9-]{1,32}$/, 'ids fit the server rule')
})

test('tiers climb Bronze → Silver → Gold → Purple → Shiny and each has a full palette', () => {
  assert.deepEqual(TIER_ORDER, ['bronze', 'silver', 'gold', 'epic', 'shiny'])
  assert.deepEqual(TIER_ORDER.map((t) => TIERS[t].label), ['Bronze', 'Silver', 'Gold', 'Purple', 'Shiny'])
  TIER_ORDER.forEach((t, i) => {
    assert.equal(TIERS[t].rank, i + 1)
    for (const key of ['rim', 'light', 'ornament', 'ink']) assert.match(TIERS[t][key], /^#[0-9A-F]{6}$/i, `${t}.${key}`)
    assert.ok(TIERS[t].stops.length >= 5)
  })
  assert.equal(TIERS.classic.rank, 0)
  assert.ok(TIERS.epic.gem && TIERS.shiny.gem && TIERS.gold.gem, 'the top tiers carry a gem')
})

test('frame ids are checked', () => {
  assert.equal(isFrameId('gold-marathon'), true)
  assert.equal(isFrameId('classic'), true)
  assert.equal(isFrameId('gold-nope'), false)
  assert.equal(isFrameId(null), false)
  assert.equal(frameById('nope'), null)
})

const LADDER = ['classic', ...TIER_ORDER]

test('each tier up keeps the extras below it, and from Silver up adds more', () => {
  for (let i = 1; i < LADDER.length; i++) {
    const [low, high] = [LADDER[i - 1], LADDER[i]]
    assert.ok(TIERS[high].bleed >= TIERS[low].bleed, `${high} bleed`)
    assert.ok(layersFor(low).every((l) => layersFor(high).includes(l)), `${high} keeps the extras below it`)
    assert.ok(movesFor(low).every((m) => movesFor(high).includes(m)), `${high} keeps the movement below it`)
    if (TIERS[high].rank >= 2) assert.ok(layersFor(high).length > layersFor(low).length, `${high} adds more`)
  }
})

test('Classic and Bronze are the plain base frame', () => {
  assert.deepEqual([...layersFor('classic'), ...layersFor('bronze')], [])
})

test('the easiest tiers stay still and the top tier moves the most', () => {
  for (const tier of ['classic', 'bronze', 'silver']) assert.deepEqual(movesFor(tier), [])
  assert.ok(movesFor('gold').length > 0)
  assert.ok(movesFor('epic').length > movesFor('gold').length)
  assert.ok(movesFor('shiny').length > movesFor('epic').length)
})

test('frame tiers follow how hard the achievement is', () => {
  const rank = (a) => TIERS[frameById(a.frame.id).tier].rank
  for (const a of ACHIEVEMENTS) {
    for (const b of ACHIEVEMENTS) {
      if (a.metric === b.metric && a.phases.at(-1) < b.phases.at(-1)) assert.ok(rank(a) < rank(b), `${a.id} < ${b.id}`)
    }
  }
})

test('frame ids already saved or synced still exist', () => {
  const saved = [
    'classic', 'bronze-trailblazer', 'bronze-slayer', 'silver-collector', 'silver-unbroken', 'gold-marathon',
    'gold-deep', 'epic-evolution', 'epic-climber', 'shiny-mega', 'shiny-legend',
  ]
  for (const id of saved) assert.ok(isFrameId(id), id)
})
