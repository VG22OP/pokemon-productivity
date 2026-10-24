import * as Notifications from 'expo-notifications'
import { AppState, Platform } from 'react-native'
import { useGame } from '../store/game'
import { alertPlan } from '../logic/alerts'

// "Your session is done" alerts while the app is in the background.
//
// The timer in the game store is the only source of truth. This file never keeps its own idea of
// what is running: every time the timer (or the alerts setting) changes it asks logic/alerts.js what
// the schedule should be and makes it so:
//   timer running  -> exactly one alert, set for the timer's end time (`timer.endsAt`)
//   anything else  -> no alert (paused, reset, switched mode, finished, alerts turned off)
// There is one fixed identifier and the work is queued one step at a time, so repeated start / pause /
// resume taps cannot leave two alerts behind, and a paused timer cannot fire at its old end.
//
// Limits (be honest with yourself about these):
//  - The OS decides the exact delivery moment. Android may delay a notification a little in battery
//    saver / Doze, and without the exact-alarm permission it can be a few minutes late.
//  - If the trainer refuses the permission, no alert is shown; the timer itself is unaffected.
//  - Expo Go on Android supports local notifications like this one, but not remote push.

const ID = 'pokefocus-timer'
const CHANNEL = 'timer'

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

// Make the schedule match the timer. `fresh`: the trainer just pressed start, so asking for permission is fine.
async function reconcile(state, fresh) {
  const plan = alertPlan(state, scheduledFor)
  if (plan.action === 'keep') return
  if (plan.action === 'cancel') {
    scheduledFor = 0
    await Notifications.cancelScheduledNotificationAsync(ID)
    if (plan.clearDelivered) await Notifications.dismissAllNotificationsAsync() // an alert already shown is stale once the timer is idle
    return
  }
  if (!(await ensurePermission(fresh))) return
  await Notifications.cancelScheduledNotificationAsync(ID) // never two alerts: replace, don't add
  await Notifications.scheduleNotificationAsync({
    identifier: ID,
    content: { title: plan.title, body: plan.body, sound: true },
    trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: new Date(plan.endsAt), channelId: CHANNEL },
  })
  scheduledFor = plan.endsAt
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
    if (Platform.OS === 'android') {
      await Notifications.setNotificationChannelAsync(CHANNEL, {
        name: 'Session timer',
        importance: Notifications.AndroidImportance.HIGH,
        vibrationPattern: [0, 250, 150, 250],
      })
    }
    await reconcile(useGame.getState(), false) // a timer that was running when the app was closed
  })

  useGame.subscribe((s, prev) => {
    if (s.timer === prev.timer && s.settings.notify === prev.settings.notify) return
    const justStarted = s.timer.running && !prev.timer.running
    run(() => reconcile(s, justStarted || (s.settings.notify && !prev.settings.notify)))
  })
}
