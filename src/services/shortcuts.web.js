import { useGame, startTimer, pauseTimer, setMode } from '../store/game'
import { useUi, toast, openShortcuts, closeShortcuts, closeTrainer, closeDexEntry, closeAvatarPicker, closeFriends, closeSettings } from '../store/ui'
import { useDesktopPrefs } from '../store/desktopPrefs'
import { shortcutFor, modeLabel } from '../logic/desktopAlerts'

// Keyboard shortcuts on a computer (web app and desktop app; the list is logic/desktopAlerts.js SHORTCUTS).
// Every timer shortcut calls the very store action its button calls, so the press syncs to the other devices
// exactly like a click. Off in Settings > On this computer.
//
// While the session-end screen is open it owns Enter and Esc (setEndingKeys), and nothing else reacts.

let endingKeys = null

// The session-end screen (components/session/SessionEndStage.js) handles 'confirm' (Enter) and 'back' (Esc).
export function setEndingKeys(fn) {
  endingKeys = fn
}

const editable = (el) => !!el && (el.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName))
// Space and Enter on a focused button press that button: leave them to it.
const pressable = (el) => !!el && (el.tagName === 'BUTTON' || el.getAttribute?.('role') === 'button' || el.getAttribute?.('role') === 'switch')

// Esc closes the page on top: the first of these that is open.
const PAGES = [
  ['shortcuts', closeShortcuts],
  ['trainer', closeTrainer],
  ['dexEntry', closeDexEntry],
  ['avatarPicker', closeAvatarPicker],
  ['friends', closeFriends],
  ['settings', closeSettings],
]

function goBack() {
  const ui = useUi.getState()
  const page = PAGES.find(([key]) => ui[key])
  if (!page) return false
  page[1]()
  return true
}

function switchTo(mode) {
  const { timer } = useGame.getState()
  if (timer.mode === mode) return
  if (timer.running) return toast(`Pause the timer to switch to ${modeLabel(mode)}`, { icon: 'pause-outline' })
  setMode(mode)
}

// Returns true when the key was used, so the browser's own handling (scrolling on Space) is skipped.
function handle(action, target) {
  if (useUi.getState().ending) {
    if ((action === 'confirm' || action === 'back') && endingKeys) {
      endingKeys(action)
      return true
    }
    return false
  }
  switch (action) {
    case 'help':
      useUi.getState().shortcuts ? closeShortcuts() : openShortcuts()
      return true
    case 'back':
      return goBack()
    case 'toggle': {
      if (pressable(target)) return false
      const { timer } = useGame.getState()
      timer.running ? pauseTimer() : startTimer()
      return true
    }
    case 'focus':
    case 'short':
    case 'long':
      switchTo(action)
      return true
    default:
      return false // Enter outside the session-end screen belongs to whatever has focus
  }
}

function onKey(e) {
  if (e.defaultPrevented || e.repeat || !useDesktopPrefs.getState().shortcuts) return
  const action = shortcutFor({ key: e.key, ctrlKey: e.ctrlKey, metaKey: e.metaKey, altKey: e.altKey, editable: editable(e.target) })
  if (action && handle(action, e.target)) e.preventDefault()
}

// Call once at startup.
export function initShortcuts() {
  document.addEventListener('keydown', onKey)
}
