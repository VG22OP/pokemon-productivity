import test from 'node:test'
import assert from 'node:assert/strict'
import { alertPlan, alertMessage, completionIsStale, wakeDelay } from '../src/logic/alerts.js'

const NOW = 1_800_000_000_000
const on = { notify: true }
const running = (over = {}) => ({ mode: 'focus', running: true, endsAt: NOW + 25 * 60_000, left: 25 * 60_000, total: 25 * 60_000, ...over })
const idle = (over = {}) => ({ mode: 'focus', running: false, endsAt: 0, left: 25 * 60_000, total: 25 * 60_000, ...over })
// the alert the OS is holding, as notifications.js passes it after scheduling: its end time and the
// settings it rings with (settings { notify: true } mean the alarm defaults: on, vibrating, 60 s, classic)
const pending = (endsAt, cfg = {}) => ({ endsAt, alarm: true, vibrate: true, ringSec: 60, tone: 'classic', ...cfg })

test('start: one alert at the timer end time', () => {
  const plan = alertPlan({ timer: running(), settings: on }, null, NOW)
  assert.equal(plan.action, 'schedule')
  assert.equal(plan.endsAt, NOW + 25 * 60_000)
  assert.match(plan.body, /25 min/)
})

test('a second look at the same running timer keeps the one alert (no duplicates on repeated taps)', () => {
  const t = running()
  assert.equal(alertPlan({ timer: t, settings: on }, pending(t.endsAt), NOW).action, 'keep')
})

test('a kept alert must ring as the settings say now; any other alert is replaced', () => {
  const t = running()
  assert.equal(alertPlan({ timer: t, settings: on }, pending(t.endsAt, { tone: 'gym' }), NOW).action, 'schedule')
  assert.equal(alertPlan({ timer: t, settings: on }, pending(t.endsAt, { ringSec: 30 }), NOW).action, 'schedule')
  assert.equal(alertPlan({ timer: t, settings: on }, pending(t.endsAt, { vibrate: false }), NOW).action, 'schedule')
  assert.equal(alertPlan({ timer: t, settings: on }, pending(t.endsAt, { alarm: false }), NOW).action, 'schedule')
  // after a restart the settings half is unknown: only a replacement is certain to be right
  assert.equal(alertPlan({ timer: t, settings: on }, { endsAt: t.endsAt }, NOW).action, 'schedule')
  // and the replacement rings as the settings say now
  const plan = alertPlan({ timer: running(), settings: { notify: true, alarmTone: 'gym', alarmRingSec: 30 } }, pending(NOW + 25 * 60_000), NOW)
  assert.equal(plan.action, 'schedule')
  assert.equal(plan.tone, 'gym')
  assert.equal(plan.ringSec, 30)
})

test('pause cancels, so nothing fires at the old end time', () => {
  const paused = idle({ left: 10 * 60_000 })
  assert.deepEqual(alertPlan({ timer: paused, settings: on }, pending(NOW + 25 * 60_000), NOW), { action: 'cancel' })
})

test('resume schedules from the remaining time, replacing nothing stale', () => {
  const resumed = running({ endsAt: NOW + 10 * 60_000, left: 10 * 60_000 })
  const plan = alertPlan({ timer: resumed, settings: on }, null, NOW) // pause had cleared it
  assert.equal(plan.action, 'schedule')
  assert.equal(plan.endsAt, NOW + 10 * 60_000)
  // and if an old one were still known, it is replaced because the end time differs
  assert.equal(alertPlan({ timer: resumed, settings: on }, pending(NOW + 25 * 60_000), NOW).action, 'schedule')
})

test('reset, mode switch and finish leave nothing pending', () => {
  for (const timer of [idle(), idle({ mode: 'short', left: 300_000, total: 300_000 }), idle({ left: 25 * 60_000 })]) {
    assert.equal(alertPlan({ timer, settings: on }, pending(NOW + 1000), NOW).action, 'cancel')
  }
})

test('turning alerts off cancels a running timer\'s alert; the timer keeps running', () => {
  assert.equal(alertPlan({ timer: running(), settings: { notify: false, alarm: false } }, pending(NOW + 25 * 60_000), NOW).action, 'cancel')
})

test('a timer that has already passed its end is not scheduled', () => {
  assert.equal(alertPlan({ timer: running({ endsAt: NOW - 5000 }), settings: on }, null, NOW).action, 'cancel')
})

test('break alerts say the break is over', () => {
  assert.equal(alertMessage({ mode: 'short', total: 300_000 }).title, 'Break over')
  assert.equal(alertMessage({ mode: 'focus', total: 60_000 }).title, 'Session complete')
})

test('alarm: rings on the alarm channel when on, a plain alert when off, and still rings with alerts off', () => {
  const t = running()
  assert.equal(alertPlan({ timer: t, settings: { notify: true, alarm: true } }, null, NOW).alarm, true)
  assert.equal(alertPlan({ timer: t, settings: { notify: true, alarm: false } }, null, NOW).alarm, false)
  assert.equal(alertPlan({ timer: t, settings: { notify: false, alarm: true } }, null, NOW).action, 'schedule', 'the alarm alone is enough to ring')
  assert.equal(alertPlan({ timer: t, settings: { notify: false, alarm: false } }, null, NOW).action, 'cancel')
  assert.equal(alertPlan({ timer: t, settings: { notify: true } }, null, NOW).alarm, true, 'older saves: the alarm is on by default')
})

test('alarm vibration choice reaches the background alert', () => {
  assert.equal(alertPlan({ timer: running(), settings: { notify: true, alarm: true, alarmVibrate: false } }, null, NOW).vibrate, false)
  assert.equal(alertPlan({ timer: running(), settings: { notify: true, alarm: true } }, null, NOW).vibrate, true)
})

test('background alarm rings as long as the chosen ring, at most a minute', async () => {
  const { backgroundRing } = await import('../src/logic/alarmSettings.js')
  assert.deepEqual([15, 30, 60, 120, undefined].map(backgroundRing), [15, 30, 60, 60, 60])
  assert.equal(alertPlan({ timer: running(), settings: { notify: true, alarm: true, alarmRingSec: 30 } }, null, NOW).ringSec, 30)
})

test('alarm tone: picked tone reaches the background alert, unknown tones fall back to classic', async () => {
  const { normalizeAlarm, toneFile } = await import('../src/logic/alarmSettings.js')
  assert.equal(alertPlan({ timer: running(), settings: { notify: true, alarm: true, alarmTone: 'gym' } }, null, NOW).tone, 'gym')
  assert.equal(alertPlan({ timer: running(), settings: { notify: true, alarm: true } }, null, NOW).tone, 'classic', 'older saves')
  assert.equal(normalizeAlarm({ alarmTone: 'greninja' }).alarmTone, 'greninja')
  assert.equal(normalizeAlarm({ alarmTone: 'nope' }).alarmTone, 'classic')
  assert.equal(normalizeAlarm({}).alarmTone, 'classic')
  assert.equal(toneFile('classic', 30), 'alarm_30.wav')
  assert.equal(toneFile('route', 15), 'tone_route_15.mp3')
})

test('a completion the app was not there for is stale once the background ring is over', () => {
  const endsAt = NOW
  // within the ring: reopening hands over to the in-app alarm, as if the trainer had been watching
  assert.equal(completionIsStale(endsAt, { alarmRingSec: 15 }, endsAt + 15_000), false)
  assert.equal(completionIsStale(endsAt, { alarmRingSec: 60 }, endsAt + 60_000), false)
  // past the ring: the alert already did the ringing, the completion is old news
  assert.equal(completionIsStale(endsAt, { alarmRingSec: 15 }, endsAt + 15_001), true)
  assert.equal(completionIsStale(endsAt, { alarmRingSec: 60 }, endsAt + 60_001), true)
  assert.equal(completionIsStale(endsAt, { alarmRingSec: 120 }, endsAt + 60_001), true) // a 2-min choice rings a minute in the background
  assert.equal(completionIsStale(endsAt, {}, endsAt + 1000), false) // older saves: the default ring
  assert.equal(completionIsStale(NOW + 5_000, { alarmRingSec: 15 }, NOW), false) // not even ended yet
})

test('a session mirrored from another device never rings here', () => {
  assert.deepEqual(alertPlan({ timer: running({ remote: true }), settings: on }, null, NOW), { action: 'cancel' })
})

test('web: wakes exactly at the end of a session this device owns', () => {
  assert.equal(wakeDelay(running(), NOW), 25 * 60_000)
  assert.equal(wakeDelay(running({ endsAt: NOW - 5000 }), NOW), 0) // already over (tab restored late): wake at once
})

test('web: no wake when nothing runs or another device owns the session', () => {
  assert.equal(wakeDelay(idle(), NOW), null)
  assert.equal(wakeDelay(running({ remote: true }), NOW), null)
  assert.equal(wakeDelay(undefined, NOW), null)
})
