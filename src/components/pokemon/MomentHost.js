import { useUi } from '../../store/ui'
import { EvolutionOverlay } from './EvolutionOverlay'
import { BadgeOverlay, MasteredOverlay } from './RewardOverlay'

// Renders the reward moment at the head of the queue, at the app root, one at a time.
export function MomentHost() {
  const { active } = useUi()
  if (!active) return null
  if (active.kind === 'evolve') return <EvolutionOverlay from={active.from} to={active.to} />
  if (active.kind === 'badge') return <BadgeOverlay badgeKey={active.key} />
  if (active.kind === 'mastered') return <MasteredOverlay />
  return null
}
