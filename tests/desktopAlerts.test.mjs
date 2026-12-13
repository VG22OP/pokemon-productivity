import test from 'node:test'
import assert from 'node:assert/strict'
import { cleanPrefs, DEFAULT_PREFS, timerStatus, tabTitle, endingTitle, timerProgress, shellSession, headsUpDelay, headsUpText, shortcutFor } from '../src/logic/desktopAlerts.js'

const NOW = 1_800_000_000_000
const MIN = 60_000
const running = (patch = {}) => ({ mode: 'focus', running: true, endsAt: NOW + 25 * MIN, left: 25 * MIN, total: 25 * MIN, ...patch })
const paused = (patch = {}) => ({ mode: 'focus', running: false, endsAt: 0, left: 12 * MIN + 34_000, total: 25 * MIN, ...patch })
const idle = (patch = {}) => ({ mode: 'focus', running: false, endsAt: 0, left: 25 * MIN, total: 25 * MIN, ...patch })

test('prefs: anything saved becomes a complete, valid set', () => {
  assert.deepEqual(cleanPrefs(undefined), DEFAULT_PREFS)
  assert.deepEqual(cleanPrefs('junk'), DEFAULT_PREFS)
  assert.deepEqual(cleanPrefs({ headsUpMin: 5, tabTimer: false, shortcuts: false, raiseOnEnd: false }), { headsUpMin: 5, tabTimer: false, shortcuts: false, raiseOnEnd: false })
  assert.equal(cleanPrefs({ headsUpMin: 3 }).headsUpMin, DEFAULT_PREFS.headsUpMin)
  assert.equal(cleanPrefs({ headsUpMin: 0 }).headsUpMin, 0)
  assert.equal(cleanPrefs({ tabTimer: 'no' }).tabTimer, true)
})

test('status: running, paused, and nothing for an unstarted timer', () => {
  assert.deepEqual(timerStatus(running(), NOW), { state: 'running', label: 'Focus', leftMs: 25 * MIN, clock: '25:00', remote: false })
  assert.equal(timerStatus(running({ mode: 'long', remote: true }), NOW).label, 'Long break')
  assert.equal(timerStatus(running({ endsAt: NOW - 5 }), NOW).leftMs, 0)
  assert.deepEqual(timerStatus(paused(), NOW), { state: 'paused', label: 'Focus', leftMs: 12 * MIN + 34_000, clock: '12:34' })
  assert.equal(timerStatus(idle(), NOW), null)
  assert.equal(timerStatus(null, NOW), null)
})

test('tab title: countdown first, so it reads in a narrow tab', () => {
  assert.equal(tabTitle(timerStatus(running(), NOW)), '25:00 · Focus – PokeFocus')
  assert.equal(tabTitle(timerStatus(running({ mode: 'short', remote: true, endsAt: NOW + 61_000 }), NOW)), '1:01 · Break (other device) – PokeFocus')
  assert.equal(tabTitle(timerStatus(paused(), NOW)), 'Paused 12:34 · Focus – PokeFocus')
  assert.equal(tabTitle(null), 'PokeFocus')
  assert.equal(endingTitle('focus'), 'Session complete – PokeFocus')
  assert.equal(endingTitle('short'), 'Break over – PokeFocus')
})

test('progress: share of the session done', () => {
  assert.equal(timerProgress(running(), NOW), 0)
  assert.equal(timerProgress(running({ endsAt: NOW + 5 * MIN }), NOW), 0.8)
  assert.equal(timerProgress(idle(), NOW), 0)
})

test('shell: the tray label, and the shell rings only a session this device owns', () => {
  const prefs = { ...DEFAULT_PREFS }
  assert.deepEqual(shellSession(running(), prefs, NOW), { label: 'Focus', endsAt: NOW + 25 * MIN, ring: true, raise: true })
  assert.deepEqual(shellSession(running({ remote: true }), prefs, NOW), { label: 'Focus on another device', endsAt: NOW + 25 * MIN, ring: false, raise: true })
  assert.deepEqual(shellSession(paused(), prefs, NOW), { label: 'Focus paused at 12:34', endsAt: null, ring: false, raise: false })
  assert.equal(shellSession(running(), { ...prefs, raiseOnEnd: false }, NOW).raise, false)
  assert.equal(shellSession(idle(), prefs, NOW), null)
})

test('heads-up: before the end of a long enough session this device owns', () => {
  assert.equal(headsUpDelay(running(), 1, NOW), 24 * MIN)
  assert.equal(headsUpDelay(running(), 5, NOW), 20 * MIN)
  assert.equal(headsUpDelay(running(), 0, NOW), null, 'off')
  assert.equal(headsUpDelay(running({ remote: true }), 1, NOW), null, 'the other device warns')
  assert.equal(headsUpDelay(paused(), 1, NOW), null)
  assert.equal(headsUpDelay(running({ endsAt: NOW + 30_000 }), 1, NOW), null, 'already inside the last minute')
  assert.equal(headsUpDelay(running({ mode: 'short', total: 5 * MIN, endsAt: NOW + 5 * MIN }), 5, NOW), null, 'no 5-minute warning on a 5-minute break')
  assert.equal(headsUpDelay(running({ mode: 'short', total: 5 * MIN, endsAt: NOW + 5 * MIN }), 1, NOW), 4 * MIN)
  assert.equal(headsUpText('focus', 1), '1 minute of focus left')
  assert.equal(headsUpText('long', 2), 'Break ends in 2 minutes')
})

test('shortcuts: keys map to actions, never while typing or with a modifier held', () => {
  assert.equal(shortcutFor({ key: ' ' }), 'toggle')
  assert.equal(shortcutFor({ key: 'Escape' }), 'back')
  assert.equal(shortcutFor({ key: 'Enter' }), 'confirm')
  assert.equal(shortcutFor({ key: '2' }), 'short')
  assert.equal(shortcutFor({ key: '?' }), 'help')
  assert.equal(shortcutFor({ key: 'x' }), null)
  assert.equal(shortcutFor({ key: ' ', editable: true }), null)
  assert.equal(shortcutFor({ key: '1', ctrlKey: true }), null)
  assert.equal(shortcutFor({ key: '1', metaKey: true }), null)
  assert.equal(shortcutFor({ key: '1', altKey: true }), null)
})
