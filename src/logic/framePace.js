// How often the web app draws its animations. Pure, so tests/framePace.test.mjs can check it;
// services/framePace.web.js applies it.
//
// Why: the browser offers a frame on every refresh of the display. On a 165 Hz screen the app's small idle
// animations were redrawn 165 times a second, which kept most of a CPU core busy for a timer sitting still.
export const ACTIVE_FPS = 60 // the window in use
export const IDLE_FPS = 30 // visible, but you are working in another window
export const COVERED_FPS = 2 // completely behind another window: only so that animations still reach their end
// A frame is asked for this long before it is due, because the display then hands out the next refresh after that.
const LEAD_MS = 3

// pet: the desktop pet's own window, which never has the focus but is always in view.
export function frameRate({ pet, focused, covered }) {
  if (pet) return ACTIVE_FPS
  if (covered) return COVERED_FPS
  return focused ? ACTIVE_FPS : IDLE_FPS
}

// How long to wait before asking the browser for the next frame, given when the last one was drawn.
export const frameWait = (now, last, fps) => Math.max(0, last + 1000 / fps - now - LEAD_MS)
