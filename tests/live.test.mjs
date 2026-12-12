import test from 'node:test'
import assert from 'node:assert/strict'
import { toServer, fromServer, betterClock, clockSample, shouldAdopt, shouldAnnounce, pollDelay, remoteExpired, REMOTE_GRACE_MS } from '../src/logic/live.js'
import { parseLiveState, isDeviceId } from '../server/src/liveRules.ts'

const timer = { mode: 'focus', running: true, endsAt: 1_000_000, left: 1_500_000, total: 1_500_000, startedAt: 900_000, cycle: 2, parked: null }

test('times are sent in server time and come back in this device time', () => {
  const sent = toServer(timer, 30_000) // the server is 30 s ahead of this device
  assert.equal(sent.endsAt, 1_030_000)
  assert.equal(sent.startedAt, 930_000)
  const back = fromServer(sent, 30_000, true)
  assert.equal(back.endsAt, timer.endsAt)
  assert.equal(back.startedAt, timer.startedAt)
  assert.equal(back.remote, true)
})

test('a device with a different clock sees the same end moment', () => {
  const phoneOffset = 30_000 // phone runs 30 s behind the server
  const webOffset = -5_000 // laptop runs 5 s ahead
  const stored = toServer(timer, phoneOffset)
  const onWeb = fromServer(stored, webOffset, true)
  assert.equal(onWeb.endsAt + webOffset, timer.endsAt + phoneOffset) // same server moment
})

test('an idle timer keeps its zero end time and null start', () => {
  const idle = { ...timer, running: false, endsAt: 0, startedAt: null }
  const sent = toServer(idle, 30_000)
  assert.equal(sent.endsAt, 0)
  assert.equal(sent.startedAt, null)
})

test('what a device sends passes the server rules', () => {
  assert.ok(parseLiveState(toServer(timer, 30_000)))
  assert.ok(parseLiveState(toServer({ ...timer, running: false, endsAt: 0, startedAt: null, parked: { left: 600_000, total: 1_500_000, startedAt: 800_000 } }, 0)))
})

test('the server refuses broken or hostile states', () => {
  assert.equal(parseLiveState(null), null)
  assert.equal(parseLiveState({ ...timer, mode: 'nap' }), null)
  assert.equal(parseLiveState({ ...timer, running: 'yes' }), null)
  assert.equal(parseLiveState({ ...timer, left: timer.total + 1 }), null)
  assert.equal(parseLiveState({ ...timer, total: 0, left: 0 }), null)
  assert.equal(parseLiveState({ ...timer, total: 10 * 3600_000 }), null)
  assert.equal(parseLiveState({ ...timer, endsAt: -1 }), null)
  assert.equal(parseLiveState({ ...timer, cycle: 1.5 }), null)
  assert.equal(parseLiveState({ ...timer, parked: { left: 'x' } }), null)
  const kept = parseLiveState({ ...timer, extra: 'dropped' })
  assert.equal('extra' in kept, false)
})

test('device ids', () => {
  assert.ok(isDeviceId('a1b2c3d4e5f6'))
  for (const v of ['', 'short', 'has space here', "x'; drop--", 123, null]) assert.equal(isDeviceId(v), false)
})

test('the shorter round trip gives the better clock', () => {
  const a = clockSample(0, 400, 10_200) // rtt 400
  const b = clockSample(1000, 1100, 11_060) // rtt 100
  assert.equal(betterClock(a, b), b)
  assert.equal(betterClock(b, a), b)
  assert.equal(b.offset, 10_010)
})

test('only newer writes from other devices are adopted', () => {
  const me = { seenSeq: 4, deviceId: 'web-device-1' }
  assert.equal(shouldAdopt({ seq: 5, deviceId: 'phone-device-1' }, me), true)
  assert.equal(shouldAdopt({ seq: 5, deviceId: 'web-device-1' }, me), false)
  assert.equal(shouldAdopt({ seq: 4, deviceId: 'phone-device-1' }, me), false)
  assert.equal(shouldAdopt(null, me), false)
})

test('polling runs only in the foreground while signed in', () => {
  assert.equal(pollDelay({ active: false, foreground: true, running: true }), null)
  assert.equal(pollDelay({ active: true, foreground: false, running: true }), null)
  assert.ok(pollDelay({ active: true, foreground: true, running: true }) < pollDelay({ active: true, foreground: true, running: false }))
})

test('a mirrored session clears only after its owner had time to report', () => {
  const t = { ...timer, remote: true }
  assert.equal(remoteExpired(t, t.endsAt + REMOTE_GRACE_MS - 1), false)
  assert.equal(remoteExpired(t, t.endsAt + REMOTE_GRACE_MS), true)
  assert.equal(remoteExpired({ ...t, remote: false }, t.endsAt + 60_000), false)
})

test('a session restored by a launch is announced once, and only by its owner', () => {
  assert.equal(shouldAnnounce({ running: true, remote: false }, false), true) // restored from storage: no press announced it
  assert.equal(shouldAnnounce({ running: true, remote: false }, true), false) // already announced at this launch
  assert.equal(shouldAnnounce({ running: true, remote: true }, false), false) // another device owns it
  assert.equal(shouldAnnounce({ running: false, remote: false }, false), false) // idle: nothing to announce
})
