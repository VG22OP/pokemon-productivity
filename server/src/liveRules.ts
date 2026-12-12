// What a device may store as the shared live timer. Pure (no database) so tests/live.test.mjs can check it.
// The stored record is rebuilt field by field from known keys, so nothing else a client sends is ever kept.

export const MODES = ['focus', 'short', 'long'] as const
const MAX_TOTAL_MS = 2 * 60 * 60_000 // well above the longest mode (60 min); stops absurd values
const MAX_CYCLE = 100
const DEVICE_ID = /^[A-Za-z0-9_-]{8,64}$/

export type LiveState = {
  mode: (typeof MODES)[number]
  running: boolean
  endsAt: number
  left: number
  total: number
  startedAt: number | null
  cycle: number
  parked: { left: number; total: number; startedAt: number | null } | null
}

const isObject = (v: unknown): v is Record<string, unknown> => v !== null && typeof v === 'object' && !Array.isArray(v)
const ms = (v: unknown) => typeof v === 'number' && Number.isFinite(v) && v >= 0
const duration = (v: unknown) => ms(v) && (v as number) <= MAX_TOTAL_MS
const timeOrNull = (v: unknown) => v === null || v === undefined || ms(v)

export const isDeviceId = (v: unknown): v is string => typeof v === 'string' && DEVICE_ID.test(v)

// What a friend may see of a trainer's live timer: only that a session is running, which kind, and when it ends
// (server ms). Never the rest of the record (time left when paused, cycle, owning device).
export type FriendLive = { mode: LiveState['mode']; running: true; endsAt: number }
const FRIEND_AHEAD_MS = 61 * 60_000 // the longest session (60 min) plus clock drift: nothing further ahead is shown

// `state` is the stored live_sessions record (null: the trainer has no row). A running, unexpired session there
// wins; otherwise `trainingUntil` (profiles.training_until, still written by older phone builds) shows as focus.
// Both lapse by themselves at their end time, so a device that goes quiet stops showing.
export function friendLive(state: unknown, trainingUntil: Date | null, now: number): FriendLive | null {
  const ahead = (endsAt: number) => endsAt > now && endsAt <= now + FRIEND_AHEAD_MS
  const live = state == null ? null : parseLiveState(state)
  if (live?.running && ahead(live.endsAt)) return { mode: live.mode, running: true, endsAt: live.endsAt }
  if (trainingUntil && ahead(trainingUntil.getTime())) return { mode: 'focus', running: true, endsAt: trainingUntil.getTime() }
  return null
}

// The checked record, or null when anything is missing or out of range.
export function parseLiveState(raw: unknown): LiveState | null {
  if (!isObject(raw)) return null
  const { mode, running, endsAt, left, total, startedAt, cycle, parked } = raw
  if (!MODES.includes(mode as LiveState['mode']) || typeof running !== 'boolean') return null
  if (!ms(endsAt) || !duration(left) || !duration(total) || (total as number) <= 0 || (left as number) > (total as number)) return null
  if (!timeOrNull(startedAt)) return null
  if (cycle !== undefined && !(Number.isInteger(cycle) && (cycle as number) >= 0 && (cycle as number) <= MAX_CYCLE)) return null
  let p: LiveState['parked'] = null
  if (parked !== null && parked !== undefined) {
    if (!isObject(parked) || !duration(parked.left) || !duration(parked.total) || !timeOrNull(parked.startedAt)) return null
    p = { left: parked.left as number, total: parked.total as number, startedAt: (parked.startedAt as number | null | undefined) ?? null }
  }
  return {
    mode: mode as LiveState['mode'],
    running,
    endsAt: endsAt as number,
    left: left as number,
    total: total as number,
    startedAt: (startedAt as number | null | undefined) ?? null,
    cycle: (cycle as number | undefined) ?? 0,
    parked: p,
  }
}
