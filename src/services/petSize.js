import { petScaleBridge } from './desktopShell'
import { petScaleOr, DEFAULT_PET_SCALE } from '../logic/pet'

// How big the roaming pet is drawn (Settings > Desktop pet): a multiple of its normal size, one of PET_SCALES.
// Kept per screen, like whether the pet is out (services/petPresence.js), because each screen has its own pet:
//   desktop app: the shell keeps it, so the app window (where it is chosen) and the pet's window (where it is
//     drawn) agree at once and it survives a restart;
//   browser: this device's localStorage, followed across tabs.

const KEY = 'pokefocus:pet-scale'
const listeners = new Set()
let scale = DEFAULT_PET_SCALE
let started = false

const web = () => typeof window !== 'undefined' && typeof document !== 'undefined'

function publish(next) {
  next = petScaleOr(next)
  if (next === scale) return
  scale = next
  listeners.forEach((fn) => fn())
}

function start() {
  if (started || !web()) return
  started = true
  const shell = petScaleBridge()
  if (shell) {
    shell.onPetScale(publish)
    shell.getPetScale().then(publish, (error) => console.error('PokeFocus: could not ask the desktop app for the pet size', error))
    return
  }
  publish(readLocal())
  window.addEventListener('storage', (e) => e.key === KEY && publish(readLocal()))
}

function readLocal() {
  try {
    return window.localStorage.getItem(KEY)
  } catch {
    return DEFAULT_PET_SCALE // storage blocked: normal size
  }
}

export function subscribePetScale(fn) {
  start()
  listeners.add(fn)
  return () => listeners.delete(fn)
}

export const getPetScale = () => scale

export function setPetScale(next) {
  if (!web()) return
  next = petScaleOr(next)
  const shell = petScaleBridge()
  if (shell) return shell.setPetScale(next) // the shell answers through onPetScale, to every window
  try {
    window.localStorage.setItem(KEY, String(next))
  } catch (error) {
    console.error('PokeFocus: could not remember the pet size', error)
  }
  publish(next)
}
