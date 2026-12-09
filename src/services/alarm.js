import { Vibration } from 'react-native'
import * as Notifications from 'expo-notifications'
import { useUi } from '../store/ui'
import { startAlarmSound, stopAlarmSound } from './audio'
import { ALARM_DEFAULTS } from '../logic/alarmSettings'

// The end-of-session alarm while the app is open: the alarm sound on a loop, a repeating vibration and
// the Session-End Stage (components/session/SessionEndStage.js) until the trainer taps it, or for the chosen ring length.
// How it rings comes from the alarm settings (Settings > Alarm): volume, vibration, ring length, gentle start.
// (With the app in the background the notification is the alarm: services/notifications.js.)
const PATTERN = [0, 700, 500]
const PREVIEW_MS = 4000
let timeout = null

function ring(s, ms) {
  const o = { ...ALARM_DEFAULTS, ...s }
  startAlarmSound(o.alarmVolume, o.alarmRamp, o.alarmTone)
  if (o.alarmVibrate) Vibration.vibrate(PATTERN, true)
  timeout = setTimeout(stopAlarm, ms ?? o.alarmRingSec * 1000)
}

// mode: the timer mode that just ended ('focus' | 'short' | 'long'); settings: the trainer's settings
export function ringAlarm(mode, settings) {
  stopAlarm()
  useUi.setState({ alarm: { mode, at: Date.now() } })
  ring(settings)
}

// Settings > Test alarm: a few seconds of the alarm as it is set now, without the card.
export function previewAlarm(settings) {
  stopAlarm()
  ring(settings, PREVIEW_MS)
}

export function stopAlarm() {
  // a background alarm notification may still be ringing: removing it stops its sound too
  Notifications.dismissAllNotificationsAsync().catch(() => {})
  clearTimeout(timeout)
  timeout = null
  stopAlarmSound()
  Vibration.cancel()
  if (useUi.getState().alarm) useUi.setState({ alarm: null })
}
