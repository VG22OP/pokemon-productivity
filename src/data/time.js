// PokeFocus runs on Indian Standard Time (UTC+5:30, no daylight saving) whatever timezone the phone is
// set to: a "day" is midnight to midnight IST, a week runs Monday to Sunday IST. Streaks, the daily
// goal, the daily task limit, the profile charts and the heatmap all use these helpers, so they agree.
// (The server counts leaderboard weeks the same way: server/src/week.ts.)
// Pure and free of Date's local-time methods, so tests behave the same on any machine.
export const IST_OFFSET_MS = 330 * 60 * 1000
export const DAY_MS = 86400000

const pad = (n) => String(n).padStart(2, '0')
const wall = (t) => new Date(t + IST_OFFSET_MS) // read it with the getUTC* methods: those are IST wall-clock values

export const dayKey = (t = Date.now()) => {
  const d = wall(t)
  return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`
}
export const startOfDay = (t) => Math.floor((t + IST_OFFSET_MS) / DAY_MS) * DAY_MS - IST_OFFSET_MS
export const weekdayIndex = (t) => (wall(t).getUTCDay() + 6) % 7 // Monday = 0
export const startOfWeek = (t) => startOfDay(t) - weekdayIndex(t) * DAY_MS
export const dayOfMonth = (t) => wall(t).getUTCDate()

const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
export const weekdayName = (t, long = false) => (long ? WEEKDAYS[wall(t).getUTCDay()] : WEEKDAYS[wall(t).getUTCDay()].slice(0, 3))
export const monthName = (t) => MONTHS[wall(t).getUTCMonth()]
// "Sat 24 Oct" (or "Saturday 24 Oct")
export const shortDate = (t, long = false) => `${weekdayName(t, long)} ${dayOfMonth(t)} ${monthName(t)}`
