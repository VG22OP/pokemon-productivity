import { useGame, pauseTimer } from '../store/game'
import { useUi, toast } from '../store/ui'
import { useDesktopPrefs } from '../store/desktopPrefs'
import { timerStatus, tabTitle, endingTitle, timerProgress, shellSession, headsUpDelay, headsUpText, APP_NAME } from '../logic/desktopAlerts'
import { notifyIfAway } from './notifications'
import { inDesktopShell, setSession } from './desktopShell'
import { feedback } from './feedback'

// What a computer adds around the timer (web app and desktop app), on top of the alarm and the session-end
// notification every device has. All of it only watches the timer; it never changes it except through the same
// store action a button press uses (the heads-up's Pause), so syncing with the phone works exactly as before.
//
//   browser:      the countdown in the tab's title and icon, so it can be read from any other tab; the title
//                 blinks while the session-end alarm waits in a tab nobody is looking at.
//   desktop app:  the shell gets the session (tray countdown, and it reopens or raises the window at the end,
//                 even if the window was closed to save memory). The window's own title stays plain.
//   both:         a heads-up shortly before the end (Settings > On this computer).
//
// Light on purpose: one 1-second ticker, running only while there is something to count down or blink; the
// icon is redrawn only when its ring visibly moves; nothing re-renders React.

const BLINK_MS = 1000
const ICON_SIZE = 32
const ICON_STEPS = 48 // the ring moves in 48 steps, so a 25-minute session redraws its icon about every 30 s

const shell = inDesktopShell()
let ticker = null
let headsUp = null
let blinkOn = false
let lastTitle = null
let lastIcon = null
let baseIcon // the page's own favicon, put back when nothing runs

const away = () => document.hidden || !document.hasFocus()
const game = () => useGame.getState()
const prefs = () => useDesktopPrefs.getState()

// ---- tab title and icon (browser only) ----

function setTitle(text) {
  if (text === lastTitle) return
  lastTitle = text
  document.title = text
}

function iconLink() {
  let link = document.querySelector('link[rel~="icon"]')
  if (!link) {
    link = document.createElement('link')
    link.rel = 'icon'
    document.head.appendChild(link)
  }
  if (baseIcon === undefined) baseIcon = link.href || '/favicon.ico'
  return link
}

// A progress ring: Poké Ball red while focusing, green on a break; hollow centre while paused.
function drawIcon(progress, mode, paused) {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = ICON_SIZE
  const g = canvas.getContext('2d')
  if (!g) return null
  const mid = ICON_SIZE / 2
  const r = mid - 3
  const color = mode === 'focus' ? '#E3350D' : '#4CC287'
  g.lineWidth = 5
  g.strokeStyle = 'rgba(128, 128, 128, 0.35)'
  g.beginPath()
  g.arc(mid, mid, r, 0, Math.PI * 2)
  g.stroke()
  g.strokeStyle = color
  g.lineCap = 'round'
  g.beginPath()
  g.arc(mid, mid, r, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.max(0.02, progress))
  g.stroke()
  g.fillStyle = color
  g.beginPath()
  g.arc(mid, mid, paused ? 3 : 6, 0, Math.PI * 2)
  g.fill()
  return canvas.toDataURL('image/png')
}

function setIcon(status, timer) {
  const key = status ? `${timer.mode}:${status.state}:${Math.round(timerProgress(timer) * ICON_STEPS)}` : 'base'
  if (key === lastIcon) return
  lastIcon = key
  const link = iconLink()
  const url = status ? drawIcon(timerProgress(timer), timer.mode, status.state === 'paused') : baseIcon
  if (url) link.href = url
}

function renderTab() {
  if (shell) return
  const { timer } = game()
  const ending = useUi.getState().ending
  if (ending && away()) {
    blinkOn = !blinkOn
    setTitle(blinkOn ? endingTitle(ending.mode) : APP_NAME)
    return
  }
  const status = prefs().tabTimer ? timerStatus(timer) : null
  setTitle(tabTitle(status))
  setIcon(status, timer)
}

// ---- the ticker: only while something counts down or blinks ----

function needsTicker() {
  if (shell) return false
  if (useUi.getState().ending && away()) return true
  return prefs().tabTimer && game().timer.running
}

function syncTicker() {
  renderTab()
  const need = needsTicker()
  if (need && !ticker) ticker = setInterval(renderTab, BLINK_MS)
  else if (!need && ticker) {
    clearInterval(ticker)
    ticker = null
  }
}

// ---- heads-up ----

function fireHeadsUp(endsAt) {
  headsUp = null
  const { timer, settings } = game()
  if (!timer.running || timer.remote || timer.endsAt !== endsAt) return
  const text = headsUpText(timer.mode, prefs().headsUpMin)
  toast(text, { icon: 'time-outline', action: { label: 'Pause', run: pauseTimer } })
  if (settings.sound) feedback.select()
  notifyIfAway({ title: text, body: timer.mode === 'focus' ? 'Time to wrap up what you are on.' : 'Get ready to focus again.', tag: 'pokefocus-heads-up' })
}

function syncHeadsUp() {
  clearTimeout(headsUp)
  headsUp = null
  const { timer } = game()
  const delay = headsUpDelay(timer, prefs().headsUpMin)
  if (delay !== null) headsUp = setTimeout(() => fireHeadsUp(timer.endsAt), delay)
}

// ---- the desktop app's shell ----

const syncShell = () => shell && setSession(shellSession(game().timer, prefs()))

// Call once at startup, after the game has loaded from disk.
export function initDesktopAlerts() {
  const sync = () => {
    syncTicker()
    syncHeadsUp()
    syncShell()
  }
  sync()
  useGame.subscribe((s, prev) => s.timer !== prev.timer && sync())
  useDesktopPrefs.subscribe(sync)
  useUi.subscribe((s, prev) => s.ending !== prev.ending && syncTicker())
  // looking back at the app (or away from it) starts or stops the blinking
  document.addEventListener('visibilitychange', syncTicker)
  window.addEventListener('focus', syncTicker)
  window.addEventListener('blur', syncTicker)
}
