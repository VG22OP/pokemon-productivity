// The desktop app's shell (desktop/: Tauri), as the web app sees it. Every call is a no-op outside the desktop
// app, so callers never check where they run.
//
// The shell injects `window.pokefocusDesktop` into its windows (desktop/src-tauri/src/bridge.js). It is the only
// way the page and the shell talk:
//   reportStatus(status)  the pet page's account status (src/pet/PetApp.js): the shell opens the app to sign in
//   setPetRect(rect)      where the pet is, in page px, or null when it is gone: the shell watches the cursor and
//                         takes clicks only over the pet, letting every other click through to the desktop
//   setInteractive(on)    a press on the pet is in progress (true) or over (false): keep taking clicks meanwhile
//   getPetOut/setPetOut/onPetOut  whether the partner is out of its Poké Ball (services/petPresence.js);
//                         setPetOut(out, ball) also passes where the Poké Ball was pressed, and onPetBall hears
//                         it in the pet's window, in its own px, just before a recall
//   getPetScale/setPetScale/onPetScale  how big the pet is drawn (services/petSize.js)
//   petReturned()         the return animation finished: the shell closes the pet's window to free its memory
//   setSession(session)   the session this window is timing (logic/desktopAlerts.js shellSession) or null: the
//                         shell counts it down in the tray and, at its end, reopens or raises the window to ring
//   onView(fn)            where the app window is: 'front' (in use), 'back' (in view behind another), 'covered'

const shell = () => (typeof window !== 'undefined' ? window.pokefocusDesktop : undefined)

export const inDesktopShell = () => !!shell()

export const reportStatus = (status) => shell()?.reportStatus?.(status)

// Sent as the pet moves: at most every RECT_MS, and only when it moved by a pixel or more.
const RECT_MS = 40
let lastRect = null
let lastSent = 0
export function setPetRect(rect, force = false) {
  const s = shell()
  if (!s?.setPetRect) return
  if (rect) rect = { x: Math.round(rect.x), y: Math.round(rect.y), w: Math.round(rect.w), h: Math.round(rect.h) }
  const same = rect && lastRect && rect.x === lastRect.x && rect.y === lastRect.y && rect.w === lastRect.w && rect.h === lastRect.h
  if (same || (rect === null && lastRect === null)) return
  const now = Date.now()
  if (!force && rect && lastRect && now - lastSent < RECT_MS) return
  lastRect = rect
  lastSent = now
  s.setPetRect(rect)
}

export const setInteractive = (on) => shell()?.setInteractive?.(on)

export const onView = (fn) => shell()?.onView?.(fn)

export const petReturned = () => shell()?.petReturned?.()

// Sent only when it changes, so the shell's watcher restarts only for a real change.
let lastSession
export function setSession(session) {
  const s = shell()
  if (!s?.setSession) return
  const key = JSON.stringify(session ?? null)
  if (key === lastSession) return
  lastSession = key
  s.setSession(session ?? null)
}

export const petOutBridge = () => {
  const s = shell()
  return typeof s?.getPetOut === 'function' ? s : null
}

export const petScaleBridge = () => {
  const s = shell()
  return typeof s?.getPetScale === 'function' ? s : null
}
