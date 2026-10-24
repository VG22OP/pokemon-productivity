// Leaderboard weeks run Monday 00:00 IST (Sunday 18:30 UTC) to the next Monday: PokeFocus keeps Indian
// time. The app's own weeks (src/data/time.js) use the same boundary, so a trainer's league and their
// leaderboard row always count the same minutes.
const IST_OFFSET_MS = 330 * 60 * 1000

export function weekBounds(now = new Date()) {
  const ist = new Date(now.getTime() + IST_OFFSET_MS) // read with getUTC*: those are IST wall-clock values
  const midnight = Date.UTC(ist.getUTCFullYear(), ist.getUTCMonth(), ist.getUTCDate())
  const day = (new Date(midnight).getUTCDay() + 6) % 7 // Monday = 0
  const start = new Date(midnight - day * 86400000 - IST_OFFSET_MS)
  const end = new Date(start.getTime() + 7 * 86400000)
  return { start, end }
}
