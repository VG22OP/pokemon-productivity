import { useUi } from '../../store/ui'
import { EvolutionOverlay } from './EvolutionOverlay'
import { MasteredOverlay } from './RewardOverlay'
import { LeagueUpOverlay } from './LeagueUpOverlay'
import { AchievementOverlay } from './AchievementOverlay'

// Renders the reward moment at the head of the queue, at the app root, one at a time. While the
// Session-End Stage is up it waits: a moment mounts (and so plays its animation) only once the stage is
// closed, instead of running unseen behind it. One focal point at a time.
export function MomentHost() {
  const active = useUi((u) => u.active)
  const ending = useUi((u) => u.ending)
  if (!active || ending) return null
  if (active.kind === 'evolve') return <EvolutionOverlay from={active.from} to={active.to} />
  if (active.kind === 'mastered') return <MasteredOverlay />
  if (active.kind === 'league') return <LeagueUpOverlay from={active.from} to={active.to} minutes={active.minutes} />
  if (active.kind === 'achievement') return <AchievementOverlay id={active.id} />
  return null
}
