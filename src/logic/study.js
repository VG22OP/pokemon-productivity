// The one list of study sessions every hours figure is built from (profile totals, this week, the
// last-7-days chart, the heatmap, best hours, shields, league).
//
// Once the server's record is known it is the source: those are exactly the rows the leaderboard
// adds up, so the profile and the leaderboard can't disagree. Sessions finished on this phone but not
// uploaded yet are added on top (they reach the server within seconds). Before the server has
// answered (first launch offline), the phone's own log stands in.
// Non-focus entries (tasks done, quits) only ever live on the phone and are always kept.
//
// local: game.log · server: [{ id, minutes, endedAt }] or null · outbox: game.outbox
export function studyLog(local, server, outbox = []) {
  if (!server) return local
  const known = new Set(server.map((s) => s.id))
  const focus = [...server, ...outbox.filter((s) => !known.has(s.id))].map((s) => ({ t: Date.parse(s.endedAt), kind: 'focus', minutes: s.minutes }))
  return [...local.filter((e) => e.kind !== 'focus'), ...focus].sort((a, b) => a.t - b.t)
}
