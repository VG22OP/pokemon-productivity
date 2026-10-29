import { backgroundRing } from './alarmSettings.js'

// What the session-end alert should be, given the timer. Pure, so tests/alerts.test.mjs can check
// the start / pause / resume / reset / finish cases; services/notifications.js carries the plan out.

export const alertMessage = (timer) => {
  const minutes = Math.max(1, Math.round((timer.total ?? 0) / 60000))
  return timer.mode === 'focus'
    ? { title: 'Session complete', body: `${minutes} min of focus done. Open PokeFocus to collect your EXP.` }
    : { title: 'Break over', body: 'Time to get back to it.' }
}

// scheduledFor: the end time of the alert already set (0 for none).
//   cancel   — nothing should be pending: the timer is paused, reset, finished, or both alerts and the alarm are off
//   keep     — an alert for exactly this end time is already set
//   schedule — set (or replace with) an alert for timer.endsAt
export function alertPlan({ timer, settings }, scheduledFor, now = Date.now()) {
  if (!timer.running || (!settings.notify && settings.alarm === false) || timer.endsAt <= now + 1000) return { action: 'cancel', clearDelivered: !timer.running }
  if (scheduledFor === timer.endsAt) return { action: 'keep' }
  // with the alarm on, the alert rings on the alarm channel with the alarm sound; otherwise a plain notification
  return { action: 'schedule', endsAt: timer.endsAt, alarm: settings.alarm !== false, vibrate: settings.alarmVibrate !== false, ringSec: backgroundRing(settings.alarmRingSec), tone: settings.alarmTone ?? 'classic', ...alertMessage(timer) }
}
