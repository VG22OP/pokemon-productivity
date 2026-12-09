import test from 'node:test'
import assert from 'node:assert/strict'
import { FRAMES, TIERS, TIER_ORDER, CLASSIC, frameById, isFrameId } from '../src/data/frames.js'
import { ACHIEVEMENTS } from '../src/data/achievements.js'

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
