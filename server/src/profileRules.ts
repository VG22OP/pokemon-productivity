// What a trainer may set on their own public profile. Pure (no database), so tests/server.test.mjs can run it.

// A frame id names one of the avatar frames the app awards for achievements (e.g. 'gold-marathon'). Frames are
// earned on the device, so the server cannot check which ones exist or who has earned which: it only keeps the
// value to a short lowercase slug, which is safe to store and to show to other trainers.
const FRAME_ID = /^[a-z0-9-]{1,32}$/

// The `frame` field of PUT /me. undefined: leave as is · null: back to the classic frame · a valid frame id.
// Anything else is ignored like an absent field, so one bad value can't block the rest of a profile update.
// The type check comes first: RegExp.test turns its argument into a string, so 5 or ['gold'] would match.
export function parseFrame(v: unknown): string | null | undefined {
  if (v === null) return null
  return typeof v === 'string' && FRAME_ID.test(v) ? v : undefined
}
