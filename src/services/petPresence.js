import { petOutBridge } from './desktopShell'
import { PET_ARRIVING, PET_BALL } from '../config'

// Whether the partner is out of its Poké Ball, roaming the screen (components/pet), or resting inside it.
// It starts inside: the Poké Ball button on the Focus screen takes it out and calls it back.
//
// Where the answer lives:
//   desktop app (desktop/: the Tauri shell): the shell owns it, so the app window, the pet window and the tray
//     always agree and it survives a restart (services/desktopShell.js). The shell announces every change to
//     its windows. It opens the pet's window only while the pet is out, with ?arrive=1 when it was just taken
//     out, so the pet comes out with its animation and cry rather than appearing silently.
//   browser: this device's localStorage. Never synced: each screen has its own pet.
//   native: there is no roaming pet, so it is always in.
//
// `loaded` turns true once the real value is known (the desktop shell answers asynchronously). `fresh` says the
// first value is itself a change made just now (the shell's ?arrive=1), so the pet greets it like one.
//
// `ball`: where the Poké Ball was when the change was made ({ x, y } in this page's px), or null when the change
// came from somewhere with no ball on screen (the tray, another tab, a restart). The pet is thrown out from it and
// recalled into it (components/pet/BallThrow.js). In the desktop app the button is in another window, so the
// shell turns the point into the pet window's px: it arrives in the URL (?bx=&by=) when the pet is taken out, and
// as a pet-ball message, just before the change, when it is called back.

const KEY = 'pokefocus:pet-out'
const listeners = new Set()
let state = { out: false, loaded: false, fresh: false, ball: null }
let started = false
let shellBall = null // the desktop shell's pet-ball message, waiting for the change it goes with

const web = () => typeof window !== 'undefined' && typeof document !== 'undefined'

function publish(out, ball = null) {
  if (state.out === out && state.loaded) return
  const fresh = !state.loaded && out && PET_ARRIVING
  state = { out, loaded: true, fresh, ball: fresh ? PET_BALL : ball }
  listeners.forEach((fn) => fn())
}

function start() {
  if (started) return
  started = true
  if (!web()) return publish(false)
  const shell = petOutBridge()
  if (shell) {
    shell.onPetBall?.((ball) => (shellBall = validBall(ball)))
    shell.onPetOut((out) => {
      publish(out === true, shellBall)
      shellBall = null
    })
    shell
      .getPetOut()
      .then((out) => publish(out === true))
      .catch((error) => {
        console.error('PokeFocus: could not ask the desktop app whether the pet is out', error)
        publish(false)
      })
    return
  }
  publish(readLocal())
  // another tab of the app changed it
  window.addEventListener('storage', (e) => e.key === KEY && publish(readLocal()))
}

function readLocal() {
  try {
    return window.localStorage.getItem(KEY) === '1'
  } catch {
    return false // storage blocked: the pet stays in
  }
}

export function subscribePetOut(fn) {
  start()
  listeners.add(fn)
  return () => listeners.delete(fn)
}

export const getPetOut = () => state

// ball: where the Poké Ball is on this page ({ x, y } px), if there is one on screen
export function setPetOut(out, ball = null) {
  if (!web()) return
  const shell = petOutBridge()
  if (shell) return shell.setPetOut(out, validBall(ball)) // the shell answers through onPetOut, to every window
  try {
    window.localStorage.setItem(KEY, out ? '1' : '0')
  } catch (error) {
    console.error('PokeFocus: could not remember whether the pet is out', error)
  }
  publish(out, validBall(ball))
}

const validBall = (b) => (b && Number.isFinite(b.x) && Number.isFinite(b.y) ? { x: b.x, y: b.y } : null)
