// The leaderboard as a short message for the system share sheet (RanksScreen's share button).
// Plain text that reads well in any chat app: the board, the top three, your own place and the reset.
import { formatMinutes } from '../data/analytics.js'
import { leagueFor } from '../data/leagues.js'

// scope: 'friends' | 'global' · rows: the board's rows, best first · me: your row (with rank) or null
// total: trainers on the board · resets: e.g. 'resets in 2d 5h' (or null)
export function shareText({ scope, rows, me, total, resets }) {
  const lines = [`PokeFocus · weekly ranks · ${scope === 'friends' ? 'Friends' : 'Everyone'}`]
  const top = rows.filter((r) => r.minutes > 0).slice(0, 3)
  if (top.length === 0) lines.push('Nobody has focused yet this week.')
  for (const r of top) lines.push(`${r.rank}. @${r.username} · ${formatMinutes(r.minutes)} · ${leagueFor(r.minutes).name}`)
  if (me) lines.push(`Me: #${me.rank} of ${total} · ${formatMinutes(me.minutes)} · ${leagueFor(me.minutes).name}`)
  lines.push(resets ? `The week ${resets}. Think you can beat me?` : 'Think you can beat me?')
  return lines.join('\n')
}
