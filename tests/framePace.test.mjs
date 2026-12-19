import { test } from 'node:test'
import assert from 'node:assert/strict'
import { frameRate, frameWait, ACTIVE_FPS, IDLE_FPS, COVERED_FPS } from '../src/logic/framePace.js'

test('full rate in use, less when not focused, almost none when covered', () => {
  assert.equal(frameRate({ focused: true, covered: false }), ACTIVE_FPS)
  assert.equal(frameRate({ focused: false, covered: false }), IDLE_FPS)
  assert.equal(frameRate({ focused: false, covered: true }), COVERED_FPS)
  assert.equal(frameRate({ pet: true, focused: false, covered: false }), ACTIVE_FPS)
})

// frames drawn in one second on a display of `hz`, asking for each as soon as frameWait allows
const drawn = (hz, fps) => {
  const refresh = 1000 / hz
  let last = 0
  let count = 0
  while (last < 1000) {
    const ask = last + frameWait(last, last, fps)
    last = (Math.floor(ask / refresh + 1e-6) + 1) * refresh
    count++
  }
  return count
}

test('a 60 Hz display keeps every frame; faster ones settle near the target', () => {
  assert.ok(drawn(60, 60) >= 59)
  for (const hz of [120, 144, 165, 240]) {
    const n = drawn(hz, 60)
    assert.ok(n >= 45 && n <= 75, `${hz} Hz drew ${n}`)
  }
})

test('an overdue frame is asked for at once', () => assert.equal(frameWait(500, 0, 60), 0))
