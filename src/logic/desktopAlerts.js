// The computer's own extras around the timer (web app and desktop app only): the countdown in the tab title and
// the tray, the heads-up before a session ends, and the keyboard shortcuts. Pure, so tests/desktopAlerts.test.mjs
// can check them; services/desktopAlerts.web.js and services/shortcuts.web.js carry them out.
//
// None of this is synced or sent anywhere. The preferences live on this computer only (store/desktopPrefs.js), and
// every timer action a shortcut takes is the same store action a button press takes, so the phone and the other
// devices see exactly what they would see from a tap.

import { formatClock } from './friendLive.js'
import { ringsAt } from './timer.js'

export const HEADS_UP_CHOICES = [0, 1, 2, 5] // minutes before the end; 0 = off

export const DEFAULT_PREFS = Object.freeze({
  headsUpMin: 1, // a heads-up this many minutes before a session ends
  tabTimer: true, // the countdown in the browser tab's title and icon
  shortcuts: true, // the keyboard shortcuts
  raiseOnEnd: true, // desktop app: bring the window to the front when time is up
})

// Saved preferences (anything: old, partial or hand-edited) -> a complete, valid set.
export function cleanPrefs(raw) {
  const p = raw && typeof raw === 'object' ? raw : {}
  const flag = (key) => (typeof p[key] === 'boolean' ? p[key] : DEFAULT_PREFS[key])
  return {
    headsUpMin: HEADS_UP_CHOICES.includes(p.headsUpMin) ? p.headsUpMin : DEFAULT_PREFS.headsUpMin,
    tabTimer: flag('tabTimer'),
    shortcuts: flag('shortcuts'),
    raiseOnEnd: flag('raiseOnEnd'),
  }
}

const MODE_LABEL = { focus: 'Focus', short: 'Break', long: 'Long break' }
export const modeLabel = (mode) => MODE_LABEL[mode] ?? 'Focus'

// What the timer is doing, for the title and the tray, or null when there is nothing to show (idle, unstarted).
//   running: { state: 'running', label, leftMs, clock, remote }  (remote: another device owns it)
//   paused:  { state: 'paused', label, leftMs, clock }
export function timerStatus(timer, now = Date.now()) {
  if (!timer) return null
  const label = modeLabel(timer.mode)
  if (timer.running) {
    const leftMs = Math.max(0, timer.endsAt - now)
    return { state: 'running', label, leftMs, clock: formatClock(leftMs), remote: !!timer.remote }
  }
  if (Number.isFinite(timer.left) && Number.isFinite(timer.total) && timer.left > 0 && timer.left < timer.total) {
    return { state: 'paused', label, leftMs: timer.left, clock: formatClock(timer.left) }
  }
  return null
}

export const APP_NAME = 'PokeFocus'

// The browser tab's title: "12:34 · Focus – PokeFocus", "Paused 12:34 · Break – PokeFocus", or just the app's name.
export function tabTitle(status) {
  if (!status) return APP_NAME
  if (status.state === 'paused') return `Paused ${status.clock} · ${status.label} – ${APP_NAME}`
  return `${status.clock} · ${status.label}${status.remote ? ' (other device)' : ''} – ${APP_NAME}`
}

// The title that blinks while the session-end alarm waits in a hidden tab.
export const endingTitle = (mode) => `${mode === 'focus' ? 'Session complete' : 'Break over'} – ${APP_NAME}`

// The fraction of the session done, 0..1, for the tab icon's ring.
export function timerProgress(timer, now = Date.now()) {
  const status = timerStatus(timer, now)
  if (!status || !(timer.total > 0)) return 0
  return Math.min(1, Math.max(0, 1 - status.leftMs / timer.total))
}

// What the desktop app's shell needs to know about the session (services/desktopShell.js setSession), or null:
//   label   for the tray: "Focus", "Break on another device", "Focus paused at 12:34"
//   endsAt  when it ends (this computer's clock, ms), only while it runs; the tray counts down to it
//   ring    this device owns the session, so the shell wakes the app at its end for the alarm
//   raise   bring the window to the front at the end (Settings > On this computer)
export function shellSession(timer, prefs, now = Date.now()) {
  const status = timerStatus(timer, now)
  if (!status) return null
  if (status.state === 'paused') return { label: `${status.label} paused at ${status.clock}`, endsAt: null, ring: false, raise: false }
  return {
    label: status.remote ? `${status.label} on another device` : status.label,
    endsAt: ringsAt(timer), // armed to run once more: the shell wakes the app only for the end that rings
    ring: !status.remote,
    raise: prefs.raiseOnEnd,
  }
}

// How long until the heads-up, or null for none: off, nothing running here, another device owns the session, the
// moment has passed, or the session is too short for a warning to help (no "5 minutes left" on a 5-minute break).
export function headsUpDelay(timer, minutes, now = Date.now()) {
  if (!minutes || !timer?.running || timer.remote || timer.repeat) return null
  const lead = minutes * 60000
  if (Number.isFinite(timer.total) && timer.total <= lead * 2) return null
  const wait = timer.endsAt - lead - now
  return wait >= 0 ? wait : null
}

export function headsUpText(mode, minutes) {
  const span = minutes === 1 ? '1 minute' : `${minutes} minutes`
  return mode === 'focus' ? `${span} of focus left` : `Break ends in ${span}`
}

// ---- keyboard shortcuts ----

// Shown on the shortcuts sheet and in Settings, in this order.
export const SHORTCUTS = [
  { keys: ['Space'], action: 'Start or pause the timer' },
  { keys: ['1', '2', '3'], action: 'Switch to Focus, Break or Long break' },
  { keys: ['Enter'], action: 'Start what comes next, when a session ends' },
  { keys: ['Esc'], action: 'Stop the alarm, or close the page you are on' },
  { keys: ['?'], action: 'Show these shortcuts' },
]

const KEY_ACTIONS = { ' ': 'toggle', Spacebar: 'toggle', Enter: 'confirm', Escape: 'back', Esc: 'back', '1': 'focus', '2': 'short', '3': 'long', '?': 'help' }

// A key press -> the shortcut it is, or null. Never while typing (editable: the key went to a text field), and
// never with Ctrl, Alt or the Windows/Command key held, so the browser's and the system's own shortcuts still work.
export function shortcutFor({ key, ctrlKey, metaKey, altKey, editable }) {
  if (editable || ctrlKey || metaKey || altKey) return null
  return KEY_ACTIONS[key] ?? null
}
