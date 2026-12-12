// Rules for sharing the timer between a trainer's devices (phone, web). Pure: no storage, no network, so
// tests/live.test.mjs can check them; store/live.js carries them out.
//
// The model:
//  - The timer is shared as its absolute end time, never as a ticking number: each device draws its own countdown,
//    and the network only carries button presses (start, pause, reset, switch) and a session's end.
//  - The device that last acted owns the session. Only the owner finishes it (EXP, history, leaderboard), so a
//    session is rewarded once however many screens show it. Another device shows it as `remote`.
//  - Devices disagree about the time. Every server reply carries the server clock; times are sent in server
//    milliseconds and converted back with this device's measured offset.

export const POLL_RUNNING_MS = 5000 // a session is running: notice a pause or stop on the other device quickly
export const POLL_IDLE_MS = 10000 // nothing running: notice a start on the other device
export const REMOTE_GRACE_MS = 8000 // a mirrored session that passed its end waits this long for its owner before clearing

const TIMER_KEYS = ['mode', 'running', 'endsAt', 'left', 'total', 'startedAt', 'cycle', 'parked']

const shift = (t, by) => (Number.isFinite(t) && t > 0 ? t + by : t)

// Local timer -> what is sent (server clock). `offset` = server time - this device's time.
export function toServer(timer, offset) {
  const out = Object.fromEntries(TIMER_KEYS.map((k) => [k, timer[k] ?? null]))
  out.endsAt = shift(timer.endsAt ?? 0, offset)
  out.startedAt = timer.startedAt == null ? null : shift(timer.startedAt, offset)
  out.cycle = timer.cycle ?? 0
  if (out.parked) out.parked = { ...out.parked, startedAt: out.parked.startedAt == null ? null : shift(out.parked.startedAt, offset) }
  return out
}

// A stored live state -> this device's timer record. remote: another device owns it.
export function fromServer(state, offset, remote) {
  const t = toServer(state, -offset)
  return { ...t, remote }
}

// The better clock offset of two samples: the one measured over the shorter round trip is the more precise.
// A sample is { offset, rtt }.
export const betterClock = (current, sample) => (!current || sample.rtt <= current.rtt ? sample : current)

// Measure a sample from one request: sent at t0, answered at t1 (this device's clock), server said `now`.
export const clockSample = (t0, t1, now) => ({ offset: now - (t0 + t1) / 2, rtt: t1 - t0 })

// Whether a fetched live record should replace this device's timer: only something newer than what this device
// last saw, and never its own write echoed back.
export const shouldAdopt = (live, { seenSeq, deviceId }) => !!live && live.seq > (seenSeq ?? 0) && live.deviceId !== deviceId

// Whether a running session this device restored at launch (from storage, so no press sent it) should be sent to
// the other devices: once per launch, and only when this device owns it.
export const shouldAnnounce = (timer, announced) => !!timer?.running && !timer.remote && !announced

// How long until the next check, or null for no polling (signed out, or the app/tab is in the background).
export function pollDelay({ active, foreground, running }) {
  if (!active || !foreground) return null
  return running ? POLL_RUNNING_MS : POLL_IDLE_MS
}

// A session mirrored from another device has passed its end and the owner has not reported it: clear it here
// (without rewards; the owner awards them when it finishes, and they arrive with the cloud save).
export const remoteExpired = (timer, now) => !!timer.remote && timer.running && now >= timer.endsAt + REMOTE_GRACE_MS
