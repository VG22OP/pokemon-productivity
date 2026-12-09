import test from 'node:test'
import assert from 'node:assert/strict'
import { switchMode, parkedLeft, msToNextTick, isMidSession } from '../src/logic/timer.js'

const MIN = 60000
const LENGTH = { focus: 25 * MIN, short: 5 * MIN, long: 15 * MIN }
const totalFor = (mode) => LENGTH[mode]
const timer = (over = {}) => ({ mode: 'focus', running: false, endsAt: 0, left: 25 * MIN, total: 25 * MIN, startedAt: null, cycle: 2, parked: null, ...over })

test('pausing focus and taking a break parks the session; going back to focus resumes it exactly', () => {
  const paused = timer({ left: 12 * MIN + 34000, startedAt: 1000 })
  assert.equal(isMidSession(paused), true)
  const onBreak = switchMode(paused, 'short', totalFor)
  assert.equal(onBreak.mode, 'short')
  assert.equal(onBreak.left, 5 * MIN)
  assert.deepEqual(onBreak.parked, { left: 12 * MIN + 34000, total: 25 * MIN, startedAt: 1000 })
  assert.equal(parkedLeft(onBreak), 12 * MIN + 34000)
  assert.equal(onBreak.cycle, 2, 'the long-break cycle count is kept')

  const back = switchMode(onBreak, 'focus', totalFor)
  assert.deepEqual(
    [back.mode, back.running, back.left, back.total, back.startedAt, back.parked],
    ['focus', false, 12 * MIN + 34000, 25 * MIN, 1000, null],
  )
  assert.equal(parkedLeft(back), null)
})

test('the parked session survives switching between breaks and a break finishing', () => {
  const onBreak = switchMode(timer({ left: 10 * MIN, startedAt: 5 }), 'short', totalFor)
  const onLong = switchMode(onBreak, 'long', totalFor)
  assert.equal(onLong.mode, 'long')
  assert.equal(onLong.parked.left, 10 * MIN)
  // a break that ended is a fresh, idle break record carrying the same parked session
  const ended = { ...onLong, left: onLong.total }
  assert.equal(switchMode(ended, 'focus', totalFor).left, 10 * MIN)
})

test('only a started focus session parks; a fresh one does not', () => {
  const fresh = switchMode(timer(), 'short', totalFor)
  assert.equal(fresh.parked, null)
  assert.equal(switchMode(fresh, 'focus', totalFor).left, 25 * MIN, 'back to a fresh focus session')
})

test('a running timer cannot switch, and picking the current mode changes nothing', () => {
  const running = timer({ running: true, endsAt: 99, left: 3 * MIN })
  assert.equal(switchMode(running, 'short', totalFor), running)
  const paused = timer({ left: 3 * MIN })
  assert.equal(switchMode(paused, 'focus', totalFor), paused, 'tapping Focus again must not reset a paused session')
})

test('the clock wakes exactly when the shown second changes', () => {
  assert.equal(msToNextTick(1500, 0), 500) // 00:02 until 1000 ms are left
  assert.equal(msToNextTick(1000, 0), 1000) // 00:01 for a whole second
  assert.equal(msToNextTick(25 * MIN, 0), 1000)
  assert.equal(msToNextTick(1, 0), 1)
  assert.equal(msToNextTick(999, 8), 1007, 'slack lands just past the boundary')
  assert.equal(msToNextTick(0), null)
  assert.equal(msToNextTick(-5), null)
  // after waking, the display has moved on by exactly one second
  for (const left of [1500, 2000, 61001, 25 * MIN]) {
    const shown = Math.ceil(left / 1000)
    assert.equal(Math.ceil((left - msToNextTick(left, 1)) / 1000), shown - 1, `from ${left}`)
  }
})
