import test from 'node:test'
import assert from 'node:assert/strict'
import { poseFor, walksIn, nextMove, stepX, clampX, dragTo, isDrag, comboTap, attackDir, petScaleOr, PET_SCALES, DEFAULT_PET_SCALE, COMBO_GAP_MS, EDGE_MARGIN } from '../src/logic/pet.js'

test('pet size: stored values are kept to the offered sizes', () => {
  for (const s of PET_SCALES) assert.equal(petScaleOr(s), s)
  assert.equal(petScaleOr('1.5'), 1.5) // localStorage gives strings
  assert.equal(petScaleOr(1.3), 1.25) // nearest offered size
  assert.equal(petScaleOr(9), PET_SCALES.at(-1))
  assert.equal(petScaleOr(0), PET_SCALES[0])
  assert.equal(petScaleOr(null), DEFAULT_PET_SCALE)
  assert.equal(petScaleOr('big'), DEFAULT_PET_SCALE)
  assert.equal(petScaleOr(NaN), DEFAULT_PET_SCALE)
})

const tapAt = (times) => {
  let combo = null
  return times.map((t) => {
    const r = comboTap(combo, t)
    combo = r.combo
    return r.special
  })
}

test('the fifth tap in a row fires the special attack, then the count starts again', () => {
  assert.deepEqual(tapAt([0, 300, 600, 900, 1200]), [false, false, false, false, true])
  assert.deepEqual(tapAt([0, 300, 600, 900, 1200, 1500, 1800, 2100, 2400, 2700]).filter(Boolean).length, 2)
})

test('a pause longer than the gap starts the count again', () => {
  const late = COMBO_GAP_MS + 1
  assert.deepEqual(tapAt([0, 300, 600, 900, 900 + late]), [false, false, false, false, false])
  assert.deepEqual(tapAt([0, 300, 600, 900, 900 + late, 1900, 2200, 2500, 2800]).at(-1), true)
})

test('it fires toward the side with more room', () => {
  assert.equal(attackDir(100, 80, 1000), 1)
  assert.equal(attackDir(800, 80, 1000), -1)
})

test('dragging follows the pointer from where the pet was grabbed, inside the window', () => {
  const grab = { dx: 20, dy: 30 } // grabbed 20 px in, 30 px down
  // window 1000 wide, sprite 80 wide, standing top at 800
  assert.deepEqual(dragTo(520, 530, grab, 1000, 800, 80), { x: 500, lift: 300 })
  assert.equal(dragTo(-50, 530, grab, 1000, 800, 80).x, EDGE_MARGIN, 'not off the left edge')
  assert.equal(dragTo(5000, 530, grab, 1000, 800, 80).x, 1000 - 80 - EDGE_MARGIN, 'not off the right edge')
  assert.equal(dragTo(520, 2000, grab, 1000, 800, 80).lift, 0, 'not below the ground')
  assert.equal(dragTo(520, -500, grab, 1000, 800, 80).lift, 800, 'not above the top')
})

test('a press that barely moves is a tap, not a drag', () => {
  assert.equal(isDrag(2, 2), false)
  assert.equal(isDrag(10, 0), true)
})

test('it walks while free and while training, and stays put asleep on a break', () => {
  assert.equal(walksIn('wander'), true)
  assert.equal(walksIn('train'), true)
  assert.equal(walksIn('nap'), false)
})

test('pose follows the timer', () => {
  assert.equal(poseFor({ running: true, mode: 'focus' }), 'train')
  assert.equal(poseFor({ running: true, mode: 'short' }), 'nap')
  assert.equal(poseFor({ running: false, mode: 'focus' }), 'wander')
  assert.equal(poseFor(undefined), 'wander')
})

test('destinations stay inside the window', () => {
  for (let i = 0; i < 200; i++) {
    const { target, restMs } = nextMove(Math.random, 300, 1000, 80)
    assert.ok(target >= EDGE_MARGIN && target <= 1000 - 80 - EDGE_MARGIN)
    assert.ok(restMs >= 1500 && restMs < 5000)
  }
})

test('walking moves toward the target at a fixed speed and stops there', () => {
  assert.deepEqual(stepX(0, 100, 1000, 50), { x: 50, dir: 1, arrived: false })
  assert.deepEqual(stepX(90, 100, 1000, 50), { x: 100, dir: 1, arrived: true })
  assert.equal(stepX(100, 0, 500, 50).dir, -1)
})

test('a tiny window still gives a valid position', () => {
  assert.equal(clampX(500, 50, 80), EDGE_MARGIN)
})
