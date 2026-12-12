// What the friends board shows for a friend who is in a session right now. Pure: no network, no clock of its own,
// so tests/friendLive.test.mjs can check it; screens/RanksScreen.js polls GET /friends/live and
// components/ranks/FriendLiveBadge.js draws the result.
//
// The server sends each friend's session as { mode, running, endsAt } with endsAt in server ms. The countdown is
// drawn here from that end time and the server clock (this device's time + the offset store/live.js measures),
// so a phone with a wrong clock still shows the right time left. Between polls nothing crosses the network.

export const FRIENDS_LIVE_POLL_MS = 15000 // while the friends board is on screen

// Friend statuses from the server -> { [username in lower case]: status }, for joining onto leaderboard rows.
export function liveByName(list) {
  const out = {}
  for (const f of list ?? []) if (f?.username && f.running && Number.isFinite(f.endsAt)) out[f.username.toLowerCase()] = { mode: f.mode, endsAt: f.endsAt }
  return out
}

export const liveFor = (byName, username) => (username ? (byName?.[username.toLowerCase()] ?? null) : null)

// m:ss, counting whole seconds up (a session with 0.4 s left still reads 0:01, never 0:00 while it runs).
export function formatClock(ms) {
  const s = Math.max(0, Math.ceil(ms / 1000))
  const m = Math.floor(s / 60)
  return `${m}:${String(s % 60).padStart(2, '0')}`
}

const minutesLeft = (ms) => {
  const m = Math.max(1, Math.ceil(ms / 60000))
  return m === 1 ? '1 minute' : `${m} minutes`
}

// A friend's status at `serverNow` -> what to draw, or null when there is nothing to show (no session, or it ended
// since the last poll). kind: 'training' (focus) | 'break' (short or long break).
export function liveView(live, serverNow) {
  if (!live || !Number.isFinite(live.endsAt)) return null
  const leftMs = live.endsAt - serverNow
  if (leftMs <= 0) return null
  const kind = live.mode === 'focus' ? 'training' : 'break'
  return { kind, leftMs, clock: formatClock(leftMs), title: kind === 'training' ? 'Training' : 'On a break' }
}

// The screen reader's version, whole minutes only so it is not re-read every second.
export function liveLabel(view, partnerName) {
  if (!view) return ''
  const left = `${minutesLeft(view.leftMs)} left`
  if (view.kind === 'break') return `On a break, ${left}`
  return partnerName ? `Training with ${partnerName}, ${left}` : `Training, ${left}`
}

// The same words to append to a board row's label: ", Training with Pikachu, 12 minutes left", or '' for nothing.
export function liveSuffix(live, serverNow, partnerName) {
  const words = liveLabel(liveView(live, serverNow), partnerName)
  return words ? `, ${words}` : ''
}
