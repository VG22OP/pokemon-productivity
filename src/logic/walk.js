// Where a walking Pokémon is, worked out from the walk itself. The walk is played by the phone's own animation
// thread; asking it for the position would send JavaScript a message on every frame, all day. The path is already
// known (from, to, how long, which easing), so the position is computed only at the moment something needs it.

// Standing still at x.
export const standAt = (x) => ({ from: x, to: x, startedAt: 0, duration: 0 })

// A walk between two points that starts now, at `speed` px a second.
export const walkTo = (from, to, speed, now) => ({ from, to, startedAt: now, duration: (Math.abs(to - from) / speed) * 1000 })

export function positionAt(leg, now, ease) {
  if (!leg.duration) return leg.to
  const t = Math.min(1, Math.max(0, (now - leg.startedAt) / leg.duration))
  return leg.from + (leg.to - leg.from) * ease(t)
}

// Interpolation ranges for a value that counts 0..n through n poses, holding each one and then jumping to the next:
// a hand-drawn step, never a glide. Driven by one looping animation, so nothing re-renders while it walks.
export function steps(poses, blink = 0.001) {
  const inputRange = []
  const outputRange = []
  poses.forEach((pose, i) => {
    inputRange.push(i, i + 1 - blink)
    outputRange.push(pose, pose)
  })
  return { inputRange, outputRange, extrapolate: 'clamp' }
}
