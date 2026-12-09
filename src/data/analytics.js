// Profile analytics, computed on the device from the activity log (store/game.js `log`).
// The log is the only source: every number and every heatmap cell below is a sum of recorded
// focus sessions, so a day with nothing logged is exactly zero.

import { IST_OFFSET_MS, DAY_MS as DAY, dayKey, startOfDay, startOfWeek, dayOfMonth, monthName, weekdayName, shortDate } from './time.js'

// Days and weeks are Indian Standard Time (data/time.js), whatever the phone's timezone; weeks start on Monday.
export const localDayKey = dayKey

// Heatmap shades by focus minutes in a day. Level 0 is "no focus recorded".
export const HEAT_LEVELS = [
  { level: 0, min: 0, label: 'None' },
  { level: 1, min: 1, label: '1–24 min' },
  { level: 2, min: 25, label: '25–49 min' },
  { level: 3, min: 50, label: '50–99 min' },
  { level: 4, min: 100, label: '100+ min' },
]
export const heatLevel = (minutes) => HEAT_LEVELS.reduce((lvl, l) => (minutes >= l.min && minutes > 0 ? l.level : lvl), 0)

const sessionMinutes = (e) => e.minutes ?? 25

// Minutes per local calendar day, from the focus entries of the log.
export function minutesByDay(log) {
  const byDay = new Map()
  for (const e of log) {
    if (e.kind !== 'focus') continue
    const key = localDayKey(e.t)
    byDay.set(key, (byDay.get(key) ?? 0) + sessionMinutes(e))
  }
  return byDay
}

// GitHub-style grid: `weeks` columns of 7 days (Monday first), the last column being this week.
// Days after today are marked `future` and carry no minutes.
export function buildHeatmap(log, now = Date.now(), weeks = 17) {
  const byDay = minutesByDay(log)
  const start = startOfWeek(now) - (weeks - 1) * 7 * DAY
  const todayKey = localDayKey(now)
  const columns = []
  const months = []
  let activeDays = 0
  let totalMinutes = 0
  for (let w = 0; w < weeks; w++) {
    const column = []
    for (let d = 0; d < 7; d++) {
      const at = start + (w * 7 + d) * DAY
      const key = dayKey(at)
      const future = key > todayKey
      const minutes = future ? 0 : byDay.get(key) ?? 0
      if (minutes > 0) activeDays++
      totalMinutes += minutes
      column.push({ key, minutes, level: heatLevel(minutes), future, isToday: key === todayKey })
      if (d === 0 && (w === 0 || dayOfMonth(at) <= 7)) months.push({ week: w, label: monthName(at) })
    }
    columns.push(column)
  }
  return { weeks: columns, months, activeDays, totalMinutes }
}

// The most focus minutes in any one Monday-to-Sunday week on record: what the league shields are earned from.
export function bestWeekMinutes(log) {
  const weeks = new Map()
  for (const e of log) {
    if (e.kind !== 'focus') continue
    const w = startOfWeek(e.t)
    weeks.set(w, (weeks.get(w) ?? 0) + sessionMinutes(e))
  }
  return Math.max(0, ...weeks.values())
}

// Focus minutes in the Monday-to-Sunday week that `now` falls in: the number the weekly league is decided on.
export function minutesInWeek(log, now = Date.now()) {
  const from = startOfWeek(now)
  return log.filter((e) => e.kind === 'focus' && e.t >= from && e.t < from + 7 * DAY).reduce((n, e) => n + sessionMinutes(e), 0)
}

// Streak = consecutive Indian-time days with at least one finished focus session, counted from the same log as
// every other number (tasks and other EXP don't count). It stays alive through today until midnight: if today
// has nothing yet, a run that ended yesterday still counts. best = the longest run on record.
export function streakFrom(log, now = Date.now()) {
  const days = new Set(log.filter((e) => e.kind === 'focus').map((e) => dayKey(e.t)))
  const today = dayKey(now)
  let current = 0
  let t = days.has(today) ? now : now - DAY
  while (days.has(dayKey(t))) {
    current++
    t -= DAY
  }
  let best = 0
  let run = 0
  let prev = null
  for (const d of [...days].sort()) {
    const next = prev && dayKey(Date.parse(prev + 'T12:00:00+05:30') + DAY) === d
    run = next ? run + 1 : 1
    best = Math.max(best, run)
    prev = d
  }
  return { current, best: Math.max(best, current) }
}

export function computeAnalytics(log, now = Date.now()) {
  const focus = log.filter((e) => e.kind === 'focus')
  const minutesIn = (from, to) => focus.filter((e) => e.t >= from && e.t < to).reduce((n, e) => n + sessionMinutes(e), 0)

  const week = startOfWeek(now)
  const thisWeek = minutesInWeek(log, now)
  const lastWeek = minutesIn(week - 7 * DAY, week)
  const delta = lastWeek > 0 ? Math.round(((thisWeek - lastWeek) / lastWeek) * 100) : null

  const today = startOfDay(now)
  const days = Array.from({ length: 7 }, (_, i) => {
    const from = today - (6 - i) * DAY
    return {
      label: weekdayName(from).slice(0, 2),
      date: shortDate(from, true),
      minutes: minutesIn(from, from + DAY),
      isToday: i === 6,
    }
  })

  // Weekly average focus: minutes over the last seven days (today included) divided by seven.
  const lastSevenDays = days.reduce((n, d) => n + d.minutes, 0)
  const weeklyAverage = Math.round(lastSevenDays / 7)

  const month = now - 30 * DAY
  const recent = focus.filter((e) => e.t >= month)
  const quits = log.filter((e) => e.kind === 'quit' && e.t >= month).length
  const completion = recent.length + quits >= 3 ? Math.round((recent.length / (recent.length + quits)) * 100) : null

  return {
    thisWeek,
    lastWeek,
    delta,
    sessionsThisWeek: focus.filter((e) => e.t >= week).length,
    tasksThisWeek: log.filter((e) => e.kind === 'task' && e.t >= week).length,
    totalMinutes: focus.reduce((n, e) => n + sessionMinutes(e), 0),
    days,
    lastSevenDays,
    weeklyAverage,
    heatmap: buildHeatmap(log, now),
    bestWeek: bestWeekMinutes(log),
    streak: streakFrom(log, now),
    completion,
  }
}

// When in the day the trainer focuses: minutes of focus in each hour of the day (IST, index 0 = 12-1 AM)
// over the last `days` days. A session is the stretch of time ending when it was logged and lasting its
// minutes, split across the hours it covers. `peak` is the busiest hour, or null with no focus yet.
export function focusByHour(log, now = Date.now(), days = 30) {
  const hours = Array(24).fill(0)
  const since = now - days * DAY
  const HOUR = 3600000
  for (const e of log) {
    if (e.kind !== 'focus' || e.t < since || e.t > now) continue
    let from = e.t - sessionMinutes(e) * 60000
    while (from < e.t) {
      const hour = Math.floor((((from + IST_OFFSET_MS) % DAY) + DAY) % DAY / HOUR)
      const next = Math.min(e.t, from + HOUR - ((((from + IST_OFFSET_MS) % HOUR) + HOUR) % HOUR))
      hours[hour] += (next - from) / 60000
      from = next
    }
  }
  const rounded = hours.map((m) => Math.round(m))
  const total = rounded.reduce((n, m) => n + m, 0)
  const top = Math.max(...rounded)
  return { hours: rounded, total, peak: top > 0 ? rounded.indexOf(top) : null, days }
}
export const formatMinutes = (min) => {
  if (min < 60) return `${min}m`
  const h = Math.floor(min / 60)
  const m = min % 60
  return m ? `${h}h ${String(m).padStart(2, '0')}m` : `${h}h`
}

// All-time totals grow without bound, so the unit steps up as they do and shows the two largest units:
// minutes, then hours (5h 20m), days (3d 4h), months (2mo 5d), years (1y 2mo). A month is 30 days and a
// year 365; the total itself stays in minutes, only the way it is shown changes.
const MIN_HOUR = 60
const MIN_DAY = 24 * MIN_HOUR
const MIN_MONTH = 30 * MIN_DAY
const MIN_YEAR = 365 * MIN_DAY
const pair = (big, bigUnit, rest, restUnit) => (rest ? `${big}${bigUnit} ${rest}${restUnit}` : `${big}${bigUnit}`)
export const formatTotalTime = (min) => {
  const total = Math.max(0, Math.floor(min) || 0)
  if (total < MIN_DAY) return formatMinutes(total)
  if (total < MIN_MONTH) return pair(Math.floor(total / MIN_DAY), 'd', Math.floor((total % MIN_DAY) / MIN_HOUR), 'h')
  if (total < MIN_YEAR) return pair(Math.floor(total / MIN_MONTH), 'mo', Math.floor((total % MIN_MONTH) / MIN_DAY), 'd')
  return pair(Math.floor(total / MIN_YEAR), 'y', Math.floor((total % MIN_YEAR) / MIN_MONTH), 'mo')
}
