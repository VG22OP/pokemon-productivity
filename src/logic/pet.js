// Behaviour rules for the roaming pet: what it does, where it walks, how fast. Pure (no DOM, no React) so
// tests/pet.test.mjs can check them; components/pet/RoamingPet.web.js runs them every frame.
//
// Only the *state* of the game decides the pose (training while a focus session runs, napping on a break).
// The pet's position is never saved or synced: each screen lets its own pet wander.

export const WALK_SPEED = 46 // px per second
export const EDGE_MARGIN = 12

// 'train' while a focus session runs, 'nap' while a break runs, otherwise the pet is free to 'wander'.
export const poseFor = (timer) => (timer?.running ? (timer.mode === 'focus' ? 'train' : 'nap') : 'wander')

// It walks around while free and while training (in its aura, bobbing as it goes); on a break it lies still and sleeps.
export const walksIn = (pose) => pose !== 'nap'

// A random next destination inside the window, and how long to rest once there. `rng` returns [0, 1).
export function nextMove(rng, x, width, spriteWidth) {
  const max = Math.max(EDGE_MARGIN, width - spriteWidth - EDGE_MARGIN)
  const far = rng() < 0.7 // most walks cross a good part of the window; the rest are short shuffles
  const reach = far ? width * 0.45 : 70
  const target = Math.min(max, Math.max(EDGE_MARGIN, x + (rng() * 2 - 1) * reach))
  return { target, restMs: 1500 + rng() * 3500 }
}

// Move `x` toward `target` by `dtMs` of walking. dir is -1 (left) or 1 (right); arrived once it gets there.
export function stepX(x, target, dtMs, speed = WALK_SPEED) {
  const gap = target - x
  const step = (speed * dtMs) / 1000
  if (Math.abs(gap) <= step) return { x: target, dir: gap < 0 ? -1 : 1, arrived: true }
  return { x: x + Math.sign(gap) * step, dir: gap < 0 ? -1 : 1, arrived: false }
}

// Where a dragged pet goes: the pointer minus where it was grabbed, kept inside the window. `lift` is px above
// the lowest line it can walk on; it walks on at that height once put down. `groundTop` is the sprite's top edge
// on that lowest line.
export function dragTo(pointerX, pointerY, grab, width, groundTop, spriteWidth) {
  return {
    x: clampX(pointerX - grab.dx, width, spriteWidth),
    lift: Math.min(Math.max(0, groundTop), Math.max(0, groundTop - (pointerY - grab.dy))),
  }
}

// A press that barely moved is a tap (the pet hops), not a drag.
export const DRAG_SLOP = 4 // px
export const isDrag = (dx, dy) => Math.hypot(dx, dy) > DRAG_SLOP

// Tapping it 5 times in a row makes it use its special attack. Taps count as "in a row" while each comes within
// COMBO_GAP_MS of the one before; the fifth fires the attack and starts the count again.
export const COMBO_TAPS = 5
export const COMBO_GAP_MS = 700
export function comboTap(combo, now) {
  const count = combo && now - combo.at <= COMBO_GAP_MS ? combo.count + 1 : 1
  if (count >= COMBO_TAPS) return { combo: null, special: true }
  return { combo: { count, at: now }, special: false }
}

// Which way to fire: towards the side of the screen with more room. x is the sprite's left edge.
export const attackDir = (x, spriteWidth, width) => (x + spriteWidth / 2 < width / 2 ? 1 : -1)

// How big the roaming pet is drawn, chosen in Settings: a multiple of its normal size.
export const PET_SCALES = [0.5, 0.75, 1, 1.25, 1.5, 1.75, 2]
export const DEFAULT_PET_SCALE = 1
// A stored or received value, made safe: anything that is not one of PET_SCALES becomes the nearest one
// (or the default when it is not a number at all).
export function petScaleOr(value) {
  const n = typeof value === 'string' ? Number(value) : value
  if (typeof n !== 'number' || !Number.isFinite(n)) return DEFAULT_PET_SCALE
  return PET_SCALES.reduce((best, s) => (Math.abs(s - n) < Math.abs(best - n) ? s : best), PET_SCALES[0])
}

// Keep a walking pet inside the window after it is resized.
export const clampX = (x, width, spriteWidth) => Math.min(Math.max(EDGE_MARGIN, width - spriteWidth - EDGE_MARGIN), Math.max(EDGE_MARGIN, x))
