// Checks for a focus session sent by a device. Pure (no database) so tests/server.test.mjs can run them.
//
// What these checks can and cannot do: the device reports when a session ended and how long it
// was, and the server cannot watch the clock itself. So it enforces what is checkable (a sane
// length, not in the future, not old, not overlapping another session of that trainer, not a
// duplicate) and bounds what a cheat can gain: at most the minutes that fit in real time, since two
// sessions can never overlap. A device that lies consistently about its own clock is not detected.

export const MIN_MINUTES = 1
export const MAX_MINUTES = 60
export const MAX_AGE_MS = 14 * 24 * 60 * 60 * 1000 // offline uploads accepted for two weeks
export const MAX_FUTURE_MS = 2 * 60 * 1000 // clock drift allowance
export const OVERLAP_GRACE_MS = 30 * 1000 // two sessions may touch (one ends as the next starts)
export const START_TOLERANCE_MS = 10 * 1000 // a session cannot be shorter on the wall clock than its minutes
export const MAX_WALL_MS = 24 * 60 * 60 * 1000 // paused sessions: from first start to finish, at most a day
// Every trainer's history was wiped at this moment (30 Oct 2026, 00:25 IST). Sessions that ended earlier are
// leftovers in an old phone's upload queue and are refused, so the wiped minutes never come back.
export const HISTORY_STARTS_AT = Date.parse('2026-10-29T18:55:30Z')

export interface SessionInput {
  id: unknown
  endedAt: unknown
  minutes: unknown
  startedAt?: unknown
}

export type Rejection = 'bad_id' | 'bad_minutes' | 'bad_time' | 'future' | 'too_old' | 'too_short' | 'too_long' | 'overlap'

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

// Checks that need nothing but the session itself. Returns why it is refused, or null.
export function checkSession(s: SessionInput, now: number): Rejection | null {
  if (typeof s.id !== 'string' || !UUID.test(s.id)) return 'bad_id'
  if (typeof s.minutes !== 'number' || !Number.isInteger(s.minutes) || s.minutes < MIN_MINUTES || s.minutes > MAX_MINUTES) return 'bad_minutes'
  const ended = typeof s.endedAt === 'string' ? Date.parse(s.endedAt) : NaN
  if (!Number.isFinite(ended)) return 'bad_time'
  if (ended > now + MAX_FUTURE_MS) return 'future'
  if (ended < now - MAX_AGE_MS || ended < HISTORY_STARTS_AT) return 'too_old'
  if (s.startedAt !== undefined && s.startedAt !== null) {
    const started = typeof s.startedAt === 'string' ? Date.parse(s.startedAt) : NaN
    if (!Number.isFinite(started)) return 'bad_time'
    const wall = ended - started
    if (wall < s.minutes * 60_000 - START_TOLERANCE_MS) return 'too_short' // claims more minutes than elapsed
    if (wall > MAX_WALL_MS) return 'too_long'
  }
  return null
}

export interface Span {
  endedAt: number // ms
  minutes: number
}

// Do two sessions cover the same stretch of time? Each is taken as its last `minutes` before it ended.
export function overlaps(a: Span, b: Span): boolean {
  const aStart = a.endedAt - a.minutes * 60_000
  const bStart = b.endedAt - b.minutes * 60_000
  return aStart + OVERLAP_GRACE_MS < b.endedAt && bStart + OVERLAP_GRACE_MS < a.endedAt
}

// How far from a session's end another one could still overlap it.
export const OVERLAP_WINDOW_MS = 2 * MAX_MINUTES * 60_000
