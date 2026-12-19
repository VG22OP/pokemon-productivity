import { PET_MODE } from '../config'
import { frameRate, frameWait } from '../logic/framePace'
import { onView } from './desktopShell'

// Paces every JavaScript animation on the page (logic/framePace.js has the rates and the reason). React Native's
// Animated, and the pet's walk, all ask for frames through window.requestAnimationFrame, so it is paced here once.
// Imported first by index.js, before anything can animate.
//
// Callbacks asked for between two frames share the next one, as in the browser's own version, and get the same
// timestamp. While nothing is animating nothing is scheduled. Hidden pages get no frames, as before.
const nativeFrame = window.requestAnimationFrame.bind(window)

let callbacks = new Map()
let nextId = 1
let last = 0
let timer = null // waiting until the next frame is due
let asked = false // the browser has been asked for it
let view = null // what the desktop shell says: 'front', 'back' or 'covered'; null in a browser

const focused = () => (view ? view === 'front' : document.hasFocus())
const fps = () => frameRate({ pet: PET_MODE, focused: focused(), covered: view === 'covered' })

function draw(now) {
  asked = false
  last = performance.now()
  const due = callbacks
  callbacks = new Map()
  running = due
  for (const [id, fn] of due) {
    if (!due.has(id)) continue // cancelled by an earlier callback of this frame
    try {
      fn(now)
    } catch (error) {
      reportError(error) // one failing animation never stops the others
    }
  }
  running = null
}
let running = null

function ask() {
  timer = null
  asked = true
  nativeFrame(draw)
}

function schedule() {
  if (timer !== null || asked) return
  const wait = frameWait(performance.now(), last, fps())
  if (wait <= 0) ask()
  else timer = setTimeout(ask, wait)
}

window.requestAnimationFrame = (fn) => {
  const id = nextId++
  callbacks.set(id, fn)
  schedule()
  return id
}
window.cancelAnimationFrame = (id) => {
  callbacks.delete(id)
  running?.delete(id)
}

// Back in use: draw at once instead of finishing a long wait.
function wake() {
  if (timer === null) return
  clearTimeout(timer)
  ask()
}
// The browser plays animated images by itself, whether or not anyone can see them: while covered they are not painted.
const style = document.createElement('style')
style.textContent = '.pf-covered img{visibility:hidden!important}'
document.head.appendChild(style)
function setView(next) {
  if (next === view) return
  const uncovered = view === 'covered'
  view = next
  document.documentElement.classList.toggle('pf-covered', next === 'covered')
  if (uncovered) wake()
}
window.addEventListener('focus', () => (view ? setView('front') : wake()))
onView(setView)
