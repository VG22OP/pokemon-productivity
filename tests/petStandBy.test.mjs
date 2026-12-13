import { test } from 'node:test'
import assert from 'node:assert/strict'
import { standByMove, standByStep } from '../src/logic/pet.js'

const rng = () => 0.5
const W = 1000
const SPRITE = 80

test('stand-by paces one step out, back, then out the other side', () => {
  const step = standByStep(SPRITE)
  let x = 400
  let side = 1
  const targets = []
  for (let i = 0; i < 4; i++) {
    const m = standByMove(rng, x, 400, side, step, W, SPRITE)
    targets.push(m.target)
    x = m.target
    side = m.side
  }
  assert.deepEqual(targets, [400 + step, 400, 400 - step, 400])
})

test('stand-by steps to the open side at a screen edge', () => {
  const step = standByStep(SPRITE)
  const m = standByMove(rng, 12, 12, -1, step, W, SPRITE) // already at the left edge
  assert.equal(m.target, 12 + step)
  assert.equal(m.side, 1)
})

test('stand-by step grows with the sprite but never below 10px', () => {
  assert.equal(standByStep(20), 10)
  assert.equal(standByStep(100), 20)
})
