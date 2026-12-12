import test from 'node:test'
import assert from 'node:assert/strict'
import { liveByName, liveFor, formatClock, liveView, liveLabel, liveSuffix } from '../src/logic/friendLive.js'
import { friendLive } from '../server/src/liveRules.ts'

const NOW = 1_800_000_000_000
const state = (patch = {}) => ({ mode: 'focus', running: true, endsAt: NOW + 25 * 60_000, left: 1_500_000, total: 1_500_000, startedAt: NOW, cycle: 1, parked: null, ...patch })

test('server: a friend sees only mode, running and end time of a running session', () => {
  assert.deepEqual(friendLive(state(), null, NOW), { mode: 'focus', running: true, endsAt: NOW + 25 * 60_000 })
  assert.deepEqual(friendLive(state({ mode: 'short', endsAt: NOW + 5 * 60_000 }), null, NOW), { mode: 'short', running: true, endsAt: NOW + 5 * 60_000 })
  const shown = friendLive({ ...state(), secret: 'x' }, null, NOW)
  assert.deepEqual(Object.keys(shown).sort(), ['endsAt', 'mode', 'running'])
})

test('server: paused, ended, idle, malformed or impossibly long sessions show nothing', () => {
  assert.equal(friendLive(state({ running: false }), null, NOW), null, 'paused')
  assert.equal(friendLive(state({ endsAt: NOW - 1 }), null, NOW), null, 'ended')
  assert.equal(friendLive(state({ endsAt: NOW + 3 * 60 * 60_000 }), null, NOW), null, 'too far ahead')
  assert.equal(friendLive({ mode: 'nap' }, null, NOW), null, 'malformed')
  assert.equal(friendLive(null, null, NOW), null, 'no row')
})

test('server: an older phone that only reports training_until still shows as training', () => {
  const until = new Date(NOW + 10 * 60_000)
  assert.deepEqual(friendLive(null, until, NOW), { mode: 'focus', running: true, endsAt: until.getTime() })
  assert.deepEqual(friendLive(state({ running: false }), until, NOW), { mode: 'focus', running: true, endsAt: until.getTime() })
  assert.equal(friendLive(null, new Date(NOW - 1000), NOW), null, 'it lapses by itself')
  // a running live session wins over the older signal
  assert.equal(friendLive(state({ mode: 'long', endsAt: NOW + 60_000 }), until, NOW).mode, 'long')
})

test('statuses join onto leaderboard rows by name, whatever the casing', () => {
  const byName = liveByName([
    { username: 'Ash_K', mode: 'focus', running: true, endsAt: NOW + 1000 },
    { username: 'misty', mode: 'short', running: false, endsAt: NOW + 1000 },
    { username: 'brock', mode: 'focus', running: true, endsAt: 'soon' },
  ])
  assert.deepEqual(liveFor(byName, 'ash_k'), { mode: 'focus', endsAt: NOW + 1000 })
  assert.equal(liveFor(byName, 'misty'), null)
  assert.equal(liveFor(byName, 'brock'), null)
  assert.equal(liveFor(byName, undefined), null)
  assert.deepEqual(liveByName(undefined), {})
})

test('the countdown reads m:ss and never shows 0:00 while running', () => {
  assert.equal(formatClock(25 * 60_000), '25:00')
  assert.equal(formatClock(61_000), '1:01')
  assert.equal(formatClock(400), '0:01')
  assert.equal(formatClock(-5), '0:00')
})

test('a view counts down from the server clock and disappears at the end', () => {
  const live = { mode: 'focus', endsAt: NOW + 90_500 }
  assert.deepEqual(liveView(live, NOW), { kind: 'training', leftMs: 90_500, clock: '1:31', title: 'Training' })
  assert.equal(liveView({ mode: 'long', endsAt: NOW + 1000 }, NOW).kind, 'break')
  assert.equal(liveView(live, NOW + 90_500), null)
  assert.equal(liveView(null, NOW), null)
})

test('screen reader labels name the partner and whole minutes left', () => {
  assert.equal(liveLabel(liveView({ mode: 'focus', endsAt: NOW + 12 * 60_000 }, NOW), 'Pikachu'), 'Training with Pikachu, 12 minutes left')
  assert.equal(liveLabel(liveView({ mode: 'focus', endsAt: NOW + 20_000 }, NOW), null), 'Training, 1 minute left')
  assert.equal(liveLabel(liveView({ mode: 'short', endsAt: NOW + 3 * 60_000 }, NOW), 'Pikachu'), 'On a break, 3 minutes left')
  assert.equal(liveLabel(null, 'Pikachu'), '')
  assert.equal(liveSuffix({ mode: 'short', endsAt: NOW + 60_000 }, NOW, 'Pikachu'), ', On a break, 1 minute left')
  assert.equal(liveSuffix({ mode: 'focus', endsAt: NOW - 1 }, NOW, 'Pikachu'), '', 'an ended session adds nothing')
  assert.equal(liveSuffix(null, NOW, 'Pikachu'), '')
})
