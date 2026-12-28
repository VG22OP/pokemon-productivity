import { useGame, checkTimer } from '../store/game'
import { alertPlan, wakeDelay } from '../logic/alerts'

// "Your session is done" on the web: the browser version of services/notifications.js, with the same exports.
//
// A browser has no scheduled notifications, and a hidden tab runs repeating timers only about once a minute
// (Chrome's intensive throttling), so the session could end a minute late and complete silently as stale.
// Instead, whenever the timer changes this file sets ONE single-shot timer for the session's exact end
// (single-shot timers are not slowed that far). When it fires it:
//   1. shows a system notification if the trainer is looking elsewhere (another tab, or another window on top of
//      this one) and the plan (logic/alerts.js alertPlan) says to alert;
//   2. finishes the session straight away (store/game.js checkTimer), so the in-app alarm rings on time.
// While the tab is on screen the Session-End Stage and the in-app alarm are the alert, as on the phone.
//
// Limits: nothing rings once the tab is closed, and the browser decides whether the notification makes a sound.
// Safari on iOS only offers notifications to a site added to the home screen; there the in-app alarm still rings.

const TAG = 'pokefocus-timer'
const supported = typeof window !== 'undefined' && 'Notification' in window

let wake = null // the single-shot timer for the session's end
let plan = null // what to show when it fires: alertPlan's 'schedule' result, or null for no notification
let shown = null // the notification on screen, closed once the trainer is back in the tab

const permissionState = () => (!supported ? 'denied' : Notification.permission === 'granted' ? 'granted' : Notification.permission === 'denied' ? 'denied' : 'unknown')
export const notificationPermission = permissionState

// Asked only right after the trainer pressed start, so the browser sees it as part of that click.
function askPermission() {
  if (!supported || Notification.permission !== 'default') return
  Notification.requestPermission().catch((error) => console.warn('PokeFocus: notification permission request failed', error))
}

function closeShown() {
  shown?.close()
  shown = null
}

// The trainer is looking elsewhere: another tab, another window, or the app minimised.
const away = () => document.hidden || !document.hasFocus()

function show({ title, body, alarm, tag = TAG }) {
  if (!supported || Notification.permission !== 'granted') return false
  try {
    closeShown()
    // an alarm stays until the trainer deals with it; a plain alert may fade like any other
    shown = new Notification(title, { body, tag, requireInteraction: !!alarm, icon: '/favicon.ico' })
    shown.onclick = () => {
      window.focus()
      closeShown()
    }
    return true
  } catch (error) {
    console.warn('PokeFocus: could not show the notification', error)
    return false
  }
}

// ---- for Settings > On this computer and the heads-up (services/desktopAlerts.web.js) ----

// Asks now; for a button press, which browsers require. Resolves to the new permissionState().
export async function requestNotifications() {
  if (!supported) return 'denied'
  if (Notification.permission === 'default') {
    try {
      await Notification.requestPermission()
    } catch (error) {
      console.warn('PokeFocus: notification permission request failed', error)
    }
  }
  return permissionState()
}

// A notification only while the trainer is looking elsewhere: on screen, the app says it itself.
export const notifyIfAway = (message) => away() && show(message)

export const testNotification = () =>
  show({ title: 'Notifications are on', body: 'PokeFocus will tell you here when a session ends.', tag: 'pokefocus-test' })

function fire() {
  wake = null
  // before finishing, which clears the plan. A plan for a later end means this one is silent ("once more").
  if (plan && away() && plan.endsAt === useGame.getState().timer.endsAt) show(plan)
  checkTimer()
}

// Make the wake and the planned notification match the timer. `fresh`: the trainer just pressed start.
function reconcile(state, fresh) {
  clearTimeout(wake)
  wake = null
  const next = alertPlan(state, null)
  plan = next.action === 'schedule' ? next : null
  if (plan && fresh) askPermission()
  const delay = wakeDelay(state.timer)
  if (delay !== null) wake = setTimeout(fire, delay)
}

// Call once at startup, after the game has loaded from disk.
export function initNotifications() {
  reconcile(useGame.getState(), false) // a timer that was running when the tab was closed
  useGame.subscribe((s, prev) => {
    if (s.timer === prev.timer && s.settings === prev.settings) return
    reconcile(s, s.timer.running && !prev.timer.running)
  })
  // back in the tab: the notification has done its job
  document.addEventListener('visibilitychange', () => !document.hidden && closeShown())
  window.addEventListener('focus', closeShown)
}
