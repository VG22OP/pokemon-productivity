// Weekly leagues, decided by focus minutes in the current leaderboard week (Monday 00:00 UTC).
// The leaderboard and the profile both call leagueFor() with the server's weekly minutes, so a
// trainer is always in the same league on both screens. Colours are flat badge fills.
export const LEAGUES = [
  { key: 'bronze', name: 'Bronze', min: 0, color: '#C98B5B' },
  { key: 'silver', name: 'Silver', min: 150, color: '#B5BDC9' }, // 2.5 h a week
  { key: 'gold', name: 'Gold', min: 360, color: '#E8B820' }, // 6 h
  { key: 'platinum', name: 'Platinum', min: 600, color: '#4FC3B5' }, // 10 h
  { key: 'diamond', name: 'Diamond', min: 900, color: '#6FA8FF' }, // 15 h
  { key: 'master', name: 'Master', min: 1260, color: '#C084FC' }, // 21 h
  { key: 'grandmaster', name: 'Grandmaster', min: 1680, color: '#E8575B' }, // 28 h
  { key: 'champion', name: 'Champion', min: 2160, color: '#FF9340' }, // 36 h
  { key: 'legend', name: 'Legend', min: 2700, color: '#FF5FA8' }, // 45 h: about 6.5 h every day
]

// Shields earned: every league up to the best week ever reached (`bestWeek` minutes).
export const earnedLeagues = (bestWeek) => LEAGUES.filter((l) => bestWeek >= l.min)

export function leagueFor(weeklyMinutes) {
  const m = Number.isFinite(weeklyMinutes) ? Math.max(0, weeklyMinutes) : 0
  return LEAGUES.reduce((current, l) => (m >= l.min ? l : current), LEAGUES[0])
}

// A promotion between two weekly totals of the same week: { from, to } leagues, or null when the league
// stayed the same (or, after a weekly reset, went down).
export function leagueUp(before, after) {
  const from = leagueFor(before)
  const to = leagueFor(after)
  return LEAGUES.indexOf(to) > LEAGUES.indexOf(from) ? { from, to } : null
}

// The league above this one and how far away it is; null at the top.
export function nextLeague(weeklyMinutes) {
  const m = Math.max(0, weeklyMinutes || 0)
  const next = LEAGUES.find((l) => l.min > m)
  if (!next) return null
  const current = leagueFor(m)
  return { league: next, remaining: next.min - m, progress: (m - current.min) / (next.min - current.min) }
}
