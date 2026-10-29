import test from 'node:test'
import assert from 'node:assert/strict'
import { alertPlan, alertMessage } from '../src/logic/alerts.js'

const NOW = 1_800_000_000_000
const on = { notify: true }
const running = (over = {}) => ({ mode: 'focus', running: true, endsAt: NOW + 25 * 60_000, left: 25 * 60_000, total: 25 * 60_000, ...over })
const idle = (over = {}) => ({ mode: 'focus', running: false, endsAt: 0, left: 25 * 60_000, total: 25 * 60_000, ...over })

test('start: one alert at the timer end time', () => {
  const plan = alertPlan({ timer: running(), settings: on }, 0, NOW)
  assert.equal(plan.action, 'schedule')
  assert.equal(plan.endsAt, NOW + 25 * 60_000)
  assert.match(plan.body, /25 min/)
})

test('a second look at the same running timer keeps the one alert (no duplicates on repeated taps)', () => {
  const t = running()
  assert.equal(alertPlan({ timer: t, settings: on }, t.endsAt, NOW).action, 'keep')
})

test('pause cancels, so nothing fires at the old end time', () => {
  const paused = idle({ left: 10 * 60_000 })
  assert.deepEqual(alertPlan({ timer: paused, settings: on }, NOW + 25 * 60_000, NOW), { action: 'cancel', clearDelivered: true })
})

test('resume schedules from the remaining time, replacing nothing stale', () => {
  const resumed = running({ endsAt: NOW + 10 * 60_000, left: 10 * 60_000 })
  const plan = alertPlan({ timer: resumed, settings: on }, 0, NOW) // pause had cleared it
  assert.equal(plan.action, 'schedule')
  assert.equal(plan.endsAt, NOW + 10 * 60_000)
  // and if an old one were still known, it is replaced because the end time differs
  assert.equal(alertPlan({ timer: resumed, settings: on }, NOW + 25 * 60_000, NOW).action, 'schedule')
})

test('reset, mode switch and finish leave nothing pending', () => {
  for (const timer of [idle(), idle({ mode: 'short', left: 300_000, total: 300_000 }), idle({ left: 25 * 60_000 })]) {
    assert.equal(alertPlan({ timer, settings: on }, NOW + 1000, NOW).action, 'cancel')
  }
})

test('turning alerts off cancels a running timer\'s alert; the timer keeps running', () => {
  assert.equal(alertPlan({ timer: running(), settings: { notify: false, alarm: false } }, NOW + 25 * 60_000, NOW).action, 'cancel')
})

test('a timer that has already passed its end is not scheduled', () => {
  assert.equal(alertPlan({ timer: running({ endsAt: NOW - 5000 }), settings: on }, 0, NOW).action, 'cancel')
})

test('break alerts say the break is over', () => {
  assert.equal(alertMessage({ mode: 'short', total: 300_000 }).title, 'Break over')
  assert.equal(alertMessage({ mode: 'focus', total: 60_000 }).title, 'Session complete')
})

test('alarm: rings on the alarm channel when on, a plain alert when off, and still rings with alerts off', () => {
  const t = running()
  assert.equal(alertPlan({ timer: t, settings: { notify: true, alarm: true } }, 0, NOW).alarm, true)
  assert.equal(alertPlan({ timer: t, settings: { notify: true, alarm: false } }, 0, NOW).alarm, false)
  assert.equal(alertPlan({ timer: t, settings: { notify: false, alarm: true } }, 0, NOW).action, 'schedule', 'the alarm alone is enough to ring')
  assert.equal(alertPlan({ timer: t, settings: { notify: false, alarm: false } }, 0, NOW).action, 'cancel')
  assert.equal(alertPlan({ timer: t, settings: { notify: true } }, 0, NOW).alarm, true, 'older saves: the alarm is on by default')
})

test('alarm vibration choice reaches the background alert', () => {
  assert.equal(alertPlan({ timer: running(), settings: { notify: true, alarm: true, alarmVibrate: false } }, 0, NOW).vibrate, false)
  assert.equal(alertPlan({ timer: running(), settings: { notify: true, alarm: true } }, 0, NOW).vibrate, true)
})

test('background alarm rings as long as the chosen ring, at most a minute', async () => {
  const { backgroundRing } = await import('../src/logic/alarmSettings.js')
  assert.deepEqual([15, 30, 60, 120, undefined].map(backgroundRing), [15, 30, 60, 60, 60])
  assert.equal(alertPlan({ timer: running(), settings: { notify: true, alarm: true, alarmRingSec: 30 } }, 0, NOW).ringSec, 30)
})

test('alarm tone: picked tone reaches the background alert, unknown tones fall back to classic', async () => {
  const { normalizeAlarm, toneFile } = await import('../src/logic/alarmSettings.js')
  assert.equal(alertPlan({ timer: running(), settings: { notify: true, alarm: true, alarmTone: 'gym' } }, 0, NOW).tone, 'gym')
  assert.equal(alertPlan({ timer: running(), settings: { notify: true, alarm: true } }, 0, NOW).tone, 'classic', 'older saves')
  assert.equal(normalizeAlarm({ alarmTone: 'greninja' }).alarmTone, 'greninja')
  assert.equal(normalizeAlarm({ alarmTone: 'nope' }).alarmTone, 'classic')
  assert.equal(normalizeAlarm({}).alarmTone, 'classic')
  assert.equal(toneFile('classic', 30), 'alarm_30.wav')
  assert.equal(toneFile('route', 15), 'tone_route_15.mp3')
})
