import { useEffect, useRef } from 'react'
import { dragTo, isDrag } from '../../logic/pet'
import { setInteractive } from '../../services/desktopShell'

// Picking the roaming pet up (web only: used by RoamingPet.web.js). Press and drag to carry it anywhere in the
// window; let go and it walks on along that height (its "lift" above the bottom), which is remembered for next
// time. A press that barely moves is a tap (onTap: see usePetTap).
//
// Movement goes straight to the walk state the frame loop draws from (`walk.current`), never through React.
// The move and release are followed on the window, not the sprite, so a fast drag or a release off the sprite
// (or outside a click-through desktop window) is never lost.
//
// On the desktop (desktop/: the Tauri shell) the pet's window lets clicks through to the apps underneath. The
// shell watches the cursor against where the pet is (RoamingPet reports it) and takes clicks only over the pet;
// while a press is in progress the page asks it to keep taking them (setInteractive), so a fast drag that
// outruns the pet is never dropped.

const LIFT_KEY = 'pokefocus:pet-lift' // this screen's walking height; never synced (each screen has its own pet)

export function savedLift() {
  const n = Number(window.localStorage?.getItem(LIFT_KEY))
  return Number.isFinite(n) && n > 0 ? n : 0
}
const saveLift = (lift) => window.localStorage?.setItem(LIFT_KEY, String(Math.round(lift)))

// Play a one-off CSS animation on the body, then go back to its idle loop.
export function playOnce(el, animation, idle) {
  if (!el) return
  el.style.animation = 'none'
  void el.offsetWidth // restart even when the same animation is already set
  el.style.animation = animation
  el.addEventListener('animationend', () => (el.style.animation = idle), { once: true })
}

export const DANGLE = 'pet-dangle 1300ms ease-in-out infinite'
export const HOP = 'pet-hop 620ms cubic-bezier(.3,.7,.4,1)'
export const SETTLE = 'pet-settle 360ms cubic-bezier(.3,.7,.4,1)'
const SETTLE_MS = 900 // after being put down it gets its bearings before walking on

// walk: the frame loop's state ({ x, lift, dragging, ... }); body: the sprite element;
// size: the sprite box; bottom: px from the window's bottom to the lowest line it walks on; idle: idle animation;
// onTap: a press that did not become a drag
export function usePetDrag({ walk, body, size, bottom, idle, onTap }) {
  const press = useRef(null) // { startX, startY, grab: { dx, dy }, moved }
  const stop = useRef(null) // removes the window listeners of the current press

  useEffect(() => () => stop.current?.(), [])

  const groundTop = () => window.innerHeight - bottom - size.height

  const pickUp = () => {
    walk.current.dragging = true
    walk.current.wake?.()
    const b = body.current
    if (!b) return
    b.style.transformOrigin = '50% 12%' // it hangs from where it was picked up
    b.style.animation = DANGLE
    b.style.cursor = 'grabbing'
  }

  const putDown = () => {
    const w = walk.current
    w.dragging = false
    w.target = w.x
    w.restUntil = performance.now() + SETTLE_MS
    saveLift(w.lift)
    const b = body.current
    if (!b) return
    b.style.transformOrigin = '50% 100%'
    b.style.cursor = 'grab'
    playOnce(b, SETTLE, idle)
  }

  const onMove = (e) => {
    const p = press.current
    if (!p) return
    if (!p.moved) {
      if (!isDrag(e.clientX - p.startX, e.clientY - p.startY)) return
      p.moved = true
      pickUp()
    }
    const w = walk.current
    const next = dragTo(e.clientX, e.clientY, p.grab, window.innerWidth, groundTop(), size.width)
    w.dir = next.x < w.x ? -1 : next.x > w.x ? 1 : w.dir
    w.x = next.x
    w.lift = next.lift
  }

  const onEnd = (e) => {
    const p = press.current
    stop.current?.()
    if (!p) return
    press.current = null
    if (p.moved) putDown()
    else if (e.type === 'pointerup') onTap?.()
    // give clicks back to the apps underneath unless the pointer is still on the pet
    if (!body.current?.contains(document.elementFromPoint(e.clientX, e.clientY))) setInteractive(false)
  }

  const onPointerDown = (e) => {
    if (e.button !== 0) return
    e.preventDefault()
    const w = walk.current
    press.current = { startX: e.clientX, startY: e.clientY, grab: { dx: e.clientX - w.x, dy: e.clientY - (groundTop() - w.lift) }, moved: false }
    setInteractive(true)
    stop.current?.()
    window.addEventListener('pointermove', onMove)
    window.addEventListener('pointerup', onEnd)
    window.addEventListener('pointercancel', onEnd)
    stop.current = () => {
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('pointerup', onEnd)
      window.removeEventListener('pointercancel', onEnd)
      stop.current = null
    }
  }

  return {
    onPointerEnter: () => setInteractive(true),
    onPointerLeave: () => {
      if (!press.current) setInteractive(false)
    },
    onPointerDown,
  }
}
