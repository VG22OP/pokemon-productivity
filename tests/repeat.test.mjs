import test from 'node:test'
import assert from 'node:assert/strict'
import { toggledRepeat, repeatedRun, ringsAt } from '../src/logic/timer.js'
import { alertPlan } from '../src/logic/alerts.js'
import { shellSession, headsUpDelay } from '../src/logic/desktopAlerts.js'
import { normalizeGame } from '../src/logic/save.js'

const MIN = 60000
const now = 1_000_000_000
const running = { mode: 'focus', running: true, endsAt: now + 10 * MIN, left: 25 * MIN, total: 25 * MIN, startedAt: now - 15 * MIN, cycle: 1, parked: null }

test('only a session under way can be armed, and pressing again disarms it', () => {
  const idle = { ...running, running: false, endsAt: 0, startedAt: null }
  assert.equal(toggledRepeat(idle), idle)
  assert.equal(toggledRepeat({ ...idle, left: 5 * MIN }).repeat, true)
  assert.equal(toggledRepeat(toggledRepeat(running)).repeat, false)
})

test('the second run starts where the first ended, and only once', () => {
  const next = repeatedRun({ ...running, repeat: true }, running.total)
  assert.equal(next.startedAt, running.endsAt)
  assert.equal(next.endsAt, running.endsAt + 25 * MIN)
  assert.equal(next.repeat, false)
  assert.equal(next.running, true)
  assert.equal(next.cycle, 1)
})

test('an armed session rings only at the end of its second run', () => {
  const armed = toggledRepeat(running)
  const second = running.endsAt + 25 * MIN
  const settings = { notify: true, alarm: true }
  assert.equal(ringsAt(running), running.endsAt)
  assert.equal(alertPlan({ timer: armed, settings }, null, now).endsAt, second)
  assert.equal(shellSession(armed, { raiseOnEnd: true }, now).endsAt, second)
  assert.equal(headsUpDelay(armed, 1, now), null)
  // once the second run has begun, the alert already set is the right one
  const plan = alertPlan({ timer: armed, settings }, null, now)
  assert.equal(alertPlan({ timer: repeatedRun(armed, armed.total), settings }, plan, running.endsAt).action, 'keep')
})

test('the choice survives closing the app', () => {
  assert.equal(normalizeGame({ timer: { ...running, repeat: true } }).timer.repeat, true)
  assert.equal(normalizeGame({ timer: running }).timer.repeat, false)
})
