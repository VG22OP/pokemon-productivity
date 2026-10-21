// Profile analytics, computed on the device from the activity log (store/game.js `log`).
// Kept to the few numbers a trainer can act on: how much, how consistent, when, and how often
// sessions get finished.

const DAY = 86400000
const startOfDay = (t) => {
  const d = new Date(t)
  d.setHours(0, 0, 0, 0)
  return d.getTime()
}
// Weeks start on Monday, matching the leaderboard.
const startOfWeek = (t) => {
  const d = new Date(startOfDay(t))
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7))
  return d.getTime()
}

const BUCKETS = [
  { key: 'morning', label: 'Mornings', range: [5, 12] },
  { key: 'afternoon', label: 'Afternoons', range: [12, 17] },
  { key: 'evening', label: 'Evenings', range: [17, 21] },
  { key: 'night', label: 'Nights', range: [21, 29] }, // 21:00 → 05:00
]
const bucketOf = (t) => {
  let h = new Date(t).getHours()
  if (h < 5) h += 24
  return BUCKETS.find((b) => h >= b.range[0] && h < b.range[1])
}

export function computeAnalytics(log, now = Date.now()) {
  const focus = log.filter((e) => e.kind === 'focus')
  const minutesIn = (from, to) => focus.filter((e) => e.t >= from && e.t < to).reduce((n, e) => n + (e.minutes ?? 25), 0)

  const week = startOfWeek(now)
  const thisWeek = minutesIn(week, week + 7 * DAY)
  const lastWeek = minutesIn(week - 7 * DAY, week)
  const delta = lastWeek > 0 ? Math.round(((thisWeek - lastWeek) / lastWeek) * 100) : null

  const today = startOfDay(now)
  const days = Array.from({ length: 7 }, (_, i) => {
    const from = today - (6 - i) * DAY
    return {
      label: new Date(from).toLocaleDateString('en-GB', { weekday: 'short' }).slice(0, 2),
      date: new Date(from).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'short' }),
      minutes: minutesIn(from, from + DAY),
      isToday: i === 6,
    }
  })

  // last 28 days, oldest first, for the consistency grid
  const grid = Array.from({ length: 28 }, (_, i) => {
    const from = today - (27 - i) * DAY
    return { minutes: minutesIn(from, from + DAY), isToday: i === 27 }
  })
  const activeDays = grid.filter((d) => d.minutes > 0).length

  const month = now - 30 * DAY
  const recent = focus.filter((e) => e.t >= month)
  const quits = log.filter((e) => e.kind === 'quit' && e.t >= month).length
  const completion = recent.length + quits >= 3 ? Math.round((recent.length / (recent.length + quits)) * 100) : null

  let bestTime = null
  if (recent.length >= 3) {
    const counts = BUCKETS.map((b) => ({ ...b, n: recent.filter((e) => bucketOf(e.t).key === b.key).length }))
    const top = counts.reduce((a, b) => (b.n > a.n ? b : a))
    bestTime = { label: top.label, share: Math.round((top.n / recent.length) * 100) }
  }

  return {
    thisWeek,
    lastWeek,
    delta,
    sessionsThisWeek: focus.filter((e) => e.t >= week).length,
    tasksThisWeek: log.filter((e) => e.kind === 'task' && e.t >= week).length,
    totalMinutes: focus.reduce((n, e) => n + (e.minutes ?? 25), 0),
    days,
    grid,
    activeDays,
    completion,
    bestTime,
  }
}

export const formatMinutes = (min) => {
  if (min < 60) return `${min}m`
  const h = Math.floor(min / 60)
  const m = min % 60
  return m ? `${h}h ${String(m).padStart(2, '0')}m` : `${h}h`
}
