import { backgroundRing } from './alarmSettings.js'
import { ringsAt } from './timer.js'

// What the session-end alert should be, given the timer. Pure, so tests/alerts.test.mjs can check
// the start / pause / resume / reset / finish cases; services/notifications.js carries the plan out.

export const alertMessage = (timer) => {
  const minutes = Math.max(1, Math.round((timer.total ?? 0) / 60000))
  return timer.mode === 'focus'
    ? { title: 'Session complete', body: `${minutes} min of focus done. Open PokeFocus to collect your EXP.` }
    : { title: 'Break over', body: 'Time to get back to it.' }
}

// How the alert rings, from the alarm settings: on the alarm channel with the alarm sound when the
// alarm is on, or as a plain notification when it is not.
const alertCfg = ({ alarm, alarmVibrate, alarmRingSec, alarmTone }) => ({
  alarm: alarm !== false,
  vibrate: alarmVibrate !== false,
  ringSec: backgroundRing(alarmRingSec),
  tone: alarmTone ?? 'classic',
})
const sameCfg = (a, b) => a && Object.keys(b).every((k) => a[k] === b[k])

// scheduled: the alert already set with the OS, null for none — its end time and, when known, the
// settings it was set with (services/notifications.js forgets the settings half across a restart).
//   cancel   — nothing should be pending: the timer is paused, reset, finished, or both alerts and the alarm are off
//   keep     — an alert for exactly this end time, ringing exactly as the settings say now, is already set
//   schedule — set (or replace with) an alert for the next end that rings (logic/timer.js ringsAt)
export function alertPlan({ timer, settings }, scheduled, now = Date.now()) {
  const endsAt = ringsAt(timer)
  // a session mirrored from another device rings there, not here
  if (!timer.running || timer.remote || (!settings.notify && settings.alarm === false) || endsAt <= now + 1000) return { action: 'cancel' }
  const cfg = alertCfg(settings)
  if (scheduled?.endsAt === endsAt && sameCfg(scheduled, cfg)) return { action: 'keep' }
  return { action: 'schedule', endsAt, ...cfg, ...alertMessage(timer) }
}

// Web: how long until this device should wake exactly at the session's end, or null for no wake (nothing running,
// or another device owns the session). A hidden browser tab slows repeating timers to once a minute, so the web
// alerts service sets one single-shot timer for the end instead (services/notifications.web.js).
export const wakeDelay = (timer, now = Date.now()) => (timer?.running && !timer.remote ? Math.max(0, timer.endsAt - now) : null)

// A session that ended while the app was not on screen is old news by the time the app opens again:
// the background alert was the alarm, and it rang for its whole length. Finishing it is bookkeeping
// — the session, EXP and streak still count — but no ring, no fanfare and no auto-started break,
// which at that point would be an alarm nobody asked for. The end stays fresh for exactly as long
// as the background alarm is still ringing (the chosen ring, at most a minute): reopening inside
// that window hands over to the in-app alarm, as if the trainer had been watching all along.
export const completionIsStale = (endsAt, settings, now = Date.now()) => now - endsAt > backgroundRing(settings?.alarmRingSec) * 1000
