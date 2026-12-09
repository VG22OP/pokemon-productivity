import { useGame } from './game'
import { useUi, toast, pushMoment } from './ui'
import { achievementStats, phasesFor, mergePhases, newlyReached, achievementById } from '../logic/achievements'

// Keeps the saved achievement phases (game.achievements) in step with the game, and celebrates new ones.
// The values are worked out from data the game already keeps (logic/achievements.js), so this only has
// to recount when that data changes. The phases are saved and synced and only ever go up.
//  - The first count after an update or on a fresh device (achievements still null) is silent: it records
//    what was already earned instead of celebrating years of history at once.
//  - A new phase is a toast; a completed achievement is a full-screen moment (AchievementOverlay) with its frame.
//  - While the Session-End Stage is up, toasts wait (moments already wait in MomentHost): one focal point at a time.
const WATCH = ['log', 'dex', 'roster', 'partner', 'mastered', 'achievements']
let waiting = []

function say(text) {
  if (useUi.getState().ending) waiting.push(text)
  else toast(text)
}

function recount(state) {
  const computed = phasesFor(achievementStats(state))
  if (state.achievements === null) {
    useGame.setState({ achievements: mergePhases(null, computed) })
    return
  }
  const merged = mergePhases(state.achievements, computed)
  const gained = newlyReached(state.achievements, merged)
  if (!gained.length) return
  useGame.setState({ achievements: merged })
  for (const g of gained) {
    const a = achievementById(g.id)
    if (g.complete) pushMoment({ kind: 'achievement', id: g.id }, 600)
    else say(`${a.title} · phase ${g.phase} of ${a.phases.length}`)
  }
}

// Call once, after the saved game has loaded from disk (App.js).
export function initAchievements() {
  recount(useGame.getState())
  useGame.subscribe((s, prev) => {
    if (WATCH.some((k) => s[k] !== prev[k])) recount(s)
  })
  useUi.subscribe((s, prev) => {
    if (prev.ending && !s.ending && waiting.length) {
      waiting.forEach((text) => toast(text))
      waiting = []
    }
  })
}
