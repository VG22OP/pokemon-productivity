// Leaderboard weeks run Monday 00:00 UTC to the next Monday.
export function weekBounds(now = new Date()) {
  const start = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()))
  const day = (start.getUTCDay() + 6) % 7 // Monday = 0
  start.setUTCDate(start.getUTCDate() - day)
  const end = new Date(start)
  end.setUTCDate(end.getUTCDate() + 7)
  return { start, end }
}
