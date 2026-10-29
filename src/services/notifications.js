import * as Notifications from 'expo-notifications'
import { AppState, Platform } from 'react-native'
import { useGame } from '../store/game'
import { alertPlan } from '../logic/alerts'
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
// A session that ends on time is never cancelled at the last moment (see cancelPending).
//
// Limits (be honest with yourself about these):
//  - The OS decides the exact delivery moment. Android may delay a notification a little in battery
//    saver / Doze, and without the exact-alarm permission it can be a few minutes late.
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
let permission = 'unknown' // 'granted' | 'denied' | 'unknown'
let warned = false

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

// Cancel the pending alert only while it is still in the future. The timer's own clock keeps ticking
// in the background, so it often "finishes" the session at the same instant the alert is due: cancelling
// then is what used to swallow every alert. An alert that is due is left alone and rings.
async function cancelPending() {
  const at = scheduledFor
  scheduledFor = 0
  if (at && at > Date.now() + 1500) await Notifications.cancelScheduledNotificationAsync(idFor(at))
}

// Make the schedule match the timer. `fresh`: the trainer just pressed start, so asking for permission is fine.
async function reconcile(state, fresh) {
  const plan = alertPlan(state, scheduledFor)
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
}

// After a restart this file has forgotten what it scheduled: drop any of our future alerts that no
// longer match the timer, so a paused or reset session can't still ring.
async function clearStale(timer) {
  const all = await Notifications.getAllScheduledNotificationsAsync()
  for (const n of all) {
    if (!n.identifier?.startsWith(PREFIX)) continue
    const at = Number(n.identifier.slice(PREFIX.length))
    const keep = timer.running && at === timer.endsAt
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