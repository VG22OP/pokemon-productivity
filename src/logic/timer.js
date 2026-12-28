// Timer rules as pure functions: switching modes without losing a paused focus session, and when the
// on-screen clock next changes. No storage, no React Native: store/game.js applies the results and
// tests/timer.test.mjs checks them.

// A focus session that was started and then paused (not running, some time already spent).
export const isMidSession = (t) => !t.running && t.left < t.total

// The record for a mode that hasn't started. `totalFor(mode)` is a fresh session's length in ms.
const fresh = (timer, mode, totalFor) => ({
  mode,
  running: false,
  endsAt: 0,
  left: totalFor(mode),
  total: totalFor(mode),
  startedAt: null,
  cycle: timer.cycle ?? 0,
  parked: timer.parked ?? null,
})

// Switching modes. A paused focus session is never thrown away by taking a break: it is parked (its time
// left, length and first start) and switching back to focus resumes it exactly where it was. Only a started
// focus session parks; a running timer can't switch; picking the mode that is already showing changes nothing.
export function switchMode(timer, mode, totalFor) {
  if (timer.running || mode === timer.mode) return timer
  if (timer.mode === 'focus' && isMidSession(timer)) {
    return { ...fresh(timer, mode, totalFor), parked: { left: timer.left, total: timer.total, startedAt: timer.startedAt ?? null } }
  }
  if (mode === 'focus' && timer.parked) {
    const { left, total, startedAt } = timer.parked
    return { mode: 'focus', running: false, endsAt: 0, left, total, startedAt, cycle: timer.cycle ?? 0, parked: null }
  }
  return fresh(timer, mode, totalFor)
}

// "Once more": the session under way is run again when it ends, without the alarm. Only one that has been started
// (running or paused) can be armed; pressing again disarms. Returns the same record when there is nothing to arm.
export const toggledRepeat = (timer) => (timer.running || isMidSession(timer) ? { ...timer, repeat: !timer.repeat } : timer)

// The second run of an armed session: it starts where the first ended, so no study time falls between them.
export const repeatedRun = (timer, total) => ({ ...timer, running: true, total, left: total, endsAt: timer.endsAt + total, startedAt: timer.endsAt, repeat: false, remote: false })

// When this device should next ring: an armed session's first end is silent, so it is the end of the second run.
export const ringsAt = (timer) => (timer.repeat ? timer.endsAt + timer.total : timer.endsAt)

// The time left in a parked focus session (ms), or null when nothing is parked.
export const parkedLeft = (timer) => timer.parked?.left ?? null

// The clock shows whole seconds rounded up (25:00 until the first second has passed), so it next changes
// when the time left crosses the next whole second down. Waking exactly then, plus a few ms of slack, keeps
// the display in step with the real clock and costs one render a second. null once the time is up.
export function msToNextTick(remainingMs, slack = 8) {
  if (!(remainingMs > 0)) return null
  const shown = Math.ceil(remainingMs / 1000)
  return remainingMs - (shown - 1) * 1000 + slack
}
