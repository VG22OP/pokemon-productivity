import * as Notifications from 'expo-notifications'
import { AppState, Platform } from 'react-native'
import { useGame } from '../store/game'
import { alertPlan } from '../logic/alerts'
import { ringsAt } from '../logic/timer'
import { toneFile } from '../logic/alarmSettings'

// "Your session is done" alerts while the app is in the background.
//
// The timer in the game store is the only source of truth. This file never keeps its own idea of
// what is running: every time the timer (or the alerts setting) changes it asks logic/alerts.js what
// the schedule should be and makes it so:
//   timer running  -> exactly one alert, set for the timer's end time (`timer.endsAt`)
//   anything else  -> no alert (paused, reset, switched mode, finished, alerts turned off)
// Each alert is named after its end time and the work is queued one step at a time, so repeated start /
// pause / resume taps cannot leave two alerts behind, and a paused timer cannot fire at its old end.
// A session that ends in the background is never cancelled at the last moment (see cancelPending);
// one that ends while the app is in use is — there the in-app alarm is the ringer.
//
// Limits (be honest with yourself about these):
//  - The OS decides the exact delivery moment. The exact-alarm permissions (app.json:
//    USE_EXACT_ALARM, SCHEDULE_EXACT_ALARM) let the library register the trigger as an exact alarm,
//    which Android fires on time even in Doze with the screen off. Without them it falls back to an
//    inexact alarm that Doze can hold back for minutes — the "screen was dark and nothing rang"
//    bug. Some phones' battery savers can still delay any alarm.
//  - If the trainer refuses the permission, no alert is shown; the timer itself is unaffected.
//  - Expo Go on Android supports local notifications like this one, but not remote push.

const PREFIX = 'pokefocus-timer-'
const CHANNEL = 'timer' // a plain notification
// The alarm: rings on Android's alarm stream (plays with the screen off and the phone locked) with a sound
// as long as the chosen ring, so it keeps ringing until the trainer opens the app or swipes it away.
// One channel per tone, ring length and vibration choice, because Android fixes a channel's sound and
// vibration when it is created. Channels are made when first needed (ensureAlarmChannel), so the phone's
// notification settings only list the ones this trainer has used. The classic ids are kept from before tones.
const alarmChannel = (tone, sec, vibrate) => `alarm-${tone && tone !== 'classic' ? `${tone}-` : ''}${sec}${vibrate ? '' : '-still'}-v2`
const TONE_NAMES = { classic: 'Classic', gym: 'Gym', route: 'Route 1', greninja: 'Greninja' }
const madeChannels = new Set()
async function ensureAlarmChannel({ tone, ringSec, vibrate }) {
  const id = alarmChannel(tone, ringSec, vibrate)
  if (Platform.OS !== 'android' || madeChannels.has(id)) return id
  await Notifications.setNotificationChannelAsync(id, {
    name: `Session alarm · ${TONE_NAMES[tone] ?? 'Classic'} · ${ringSec} s${vibrate ? '' : ' · no vibration'}`,
    importance: Notifications.AndroidImportance.MAX,
    sound: toneFile(tone, ringSec), // bundled by the expo-notifications plugin (app.json); Expo Go uses its default sound
    ...(vibrate ? { vibrationPattern: [0, 700, 500, 700, 500, 700, 500, 700] } : { enableVibrate: false }),
    audioAttributes: { usage: Notifications.AndroidAudioUsage.ALARM, contentType: Notifications.AndroidAudioContentType.SONIFICATION },
    lockscreenVisibility: Notifications.AndroidNotificationVisibility.PUBLIC,
  })
  madeChannels.add(id)
  return id
}
const OLD_CHANNELS = ['alarm-v1', 'alarm-still-v1'] // the first version: a 1.6 s sound, replaced by the above
// (Android fixes a channel's sound and vibration when it is created, so a different one means a new channel id.)
const idFor = (endsAt) => `${PREFIX}${endsAt}`

let queue = Promise.resolve()
let scheduledFor = 0 // the end time of the alert currently scheduled, 0 for none
let scheduledCfg = null // the settings it was scheduled with ({ alarm, vibrate, ringSec, tone }); null after a restart
let permission = 'unknown' // 'granted' | 'denied' | 'unknown'
let warned = false

// The alert currently pending, as logic/alerts.js sees it: its end time and, when known, the
// settings it was set with. After a restart only the end time is known, so alertPlan replaces it.
const scheduledAlert = () => (scheduledFor ? { endsAt: scheduledFor, ...(scheduledCfg ?? {}) } : null)

const run = (job) => {
  queue = queue.then(job).catch((error) => {
    if (!warned) console.warn('PokeFocus: notifications unavailable', error?.message ?? error)
    warned = true
  })
  return queue
}

export const notificationPermission = () => permission

async function ensurePermission(ask) {
  let { status, canAskAgain } = await Notifications.getPermissionsAsync()
  if (status !== 'granted' && ask && canAskAgain) ({ status } = await Notifications.requestPermissionsAsync())
  permission = status === 'granted' ? 'granted' : status === 'undetermined' ? 'unknown' : 'denied'
  return status === 'granted'
}

// Cancel the pending alert. While the app is in use the timer on screen owns the end and the
// in-app alarm (services/alarm.js) is the ringer, so an alert that is about to fire is cancelled
// too: a pause in the last moments of a session used to leave it behind, and it then rang at a
// timer that had time left, or at one that was only paused. In the background the alert is the
// only ringer and the timer may be a moment from finishing itself, so a due alert is left to ring.
async function cancelPending() {
  const at = scheduledFor
  scheduledFor = 0
  scheduledCfg = null
  if (at && (AppState.currentState === 'active' || at > Date.now() + 1500)) await Notifications.cancelScheduledNotificationAsync(idFor(at))
}

// Make the schedule match the timer. `fresh`: the trainer just pressed start, so asking for permission is fine.
async function reconcile(state, fresh) {
  const plan = alertPlan(state, scheduledAlert())
  if (plan.action === 'keep') return
  if (plan.action === 'cancel') return cancelPending()
  if (!(await ensurePermission(fresh))) return
  await cancelPending() // never two pending alerts: replace, don't add
  const channelId = plan.alarm ? await ensureAlarmChannel(plan) : CHANNEL
  await Notifications.scheduleNotificationAsync({
    identifier: idFor(plan.endsAt),
    content: {
      title: plan.title,
      body: plan.body,
      sound: plan.alarm ? toneFile(plan.tone, plan.ringSec) : true,
      priority: plan.alarm ? Notifications.AndroidNotificationPriority.MAX : Notifications.AndroidNotificationPriority.HIGH,
    },
    trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: new Date(plan.endsAt), channelId },
  })
  scheduledFor = plan.endsAt
  scheduledCfg = { alarm: plan.alarm, vibrate: plan.vibrate, ringSec: plan.ringSec, tone: plan.tone }
}

// After a restart this file has forgotten what it scheduled: drop any of our future alerts that no
// longer match the timer, so a paused or reset session can't still ring.
async function clearStale(timer) {
  const all = await Notifications.getAllScheduledNotificationsAsync()
  for (const n of all) {
    if (!n.identifier?.startsWith(PREFIX)) continue
    const at = Number(n.identifier.slice(PREFIX.length))
    const keep = timer.running && at === ringsAt(timer)
    // kept by end time only: the settings it was set with are forgotten across a restart (cfg null),
    // so the next reconcile replaces it with one that certainly rings as the settings say now.
    if (keep) scheduledFor = at
    else if (at > Date.now() + 1500) await Notifications.cancelScheduledNotificationAsync(n.identifier)
  }
}

// Call once at startup, after the game has loaded from disk.
export function initNotifications() {
  run(async () => {
    Notifications.setNotificationHandler({
      // while the app is open the in-app celebration is the alert: no banner on top of it
      handleNotification: async () => ({
        shouldShowBanner: AppState.currentState !== 'active',
        shouldShowList: true,
        shouldPlaySound: AppState.currentState !== 'active',
        shouldSetBadge: false,
      }),
    })
    // Android needs the channel to exist before it will show the permission prompt or any alert
    if (Platform.OS === 'android') {
      await Notifications.setNotificationChannelAsync(CHANNEL, {
        name: 'Session timer',
        importance: Notifications.AndroidImportance.HIGH,
        vibrationPattern: [0, 250, 150, 250],
      })
      for (const id of OLD_CHANNELS) await Notifications.deleteNotificationChannelAsync(id).catch(() => {})
    }
    await clearStale(useGame.getState().timer)
    await reconcile(useGame.getState(), false) // a timer that was running when the app was closed
  })

  useGame.subscribe((s, prev) => {
    if (s.timer === prev.timer && s.settings.notify === prev.settings.notify && s.settings.alarm === prev.settings.alarm && s.settings.alarmVibrate === prev.settings.alarmVibrate && s.settings.alarmRingSec === prev.settings.alarmRingSec && s.settings.alarmTone === prev.settings.alarmTone) return
    const justStarted = s.timer.running && !prev.timer.running
    run(() => reconcile(s, justStarted || (s.settings.notify && !prev.settings.notify)))
  })

  // once the trainer is back in the app, alerts already shown have done their job
  AppState.addEventListener('change', (next) => {
    if (next === 'active') run(() => Notifications.dismissAllNotificationsAsync())
  })
}
