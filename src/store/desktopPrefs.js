import { create } from 'zustand'
import { cleanPrefs, DEFAULT_PREFS } from '../logic/desktopAlerts'

// This computer's own alert and shortcut preferences (Settings > On this computer): the heads-up, the countdown in
// the tab, the keyboard shortcuts and the desktop app's pop-up. Kept in this browser's localStorage only and
// followed across its tabs. Deliberately NOT part of the game's settings: those sync to the trainer's phone, which
// has none of these features, so nothing here can change what the phone does.

const KEY = 'pokefocus:desktop-prefs'

const web = () => typeof window !== 'undefined' && typeof document !== 'undefined'

function readLocal() {
  if (!web()) return DEFAULT_PREFS
  try {
    return cleanPrefs(JSON.parse(window.localStorage.getItem(KEY) ?? 'null'))
  } catch (error) {
    console.warn('PokeFocus: computer preferences could not be read, using the defaults', error)
    return DEFAULT_PREFS
  }
}

export const useDesktopPrefs = create(readLocal)

export function setDesktopPref(key, value) {
  const next = cleanPrefs({ ...useDesktopPrefs.getState(), [key]: value })
  useDesktopPrefs.setState(next)
  if (!web()) return
  try {
    window.localStorage.setItem(KEY, JSON.stringify(next))
  } catch (error) {
    console.error('PokeFocus: could not remember the computer preferences', error)
  }
}

// another tab of this browser changed them
if (web()) window.addEventListener('storage', (e) => e.key === KEY && useDesktopPrefs.setState(readLocal()))
