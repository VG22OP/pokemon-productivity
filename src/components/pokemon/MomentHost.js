import { useUi } from '../../store/ui'
import { EvolutionOverlay } from './EvolutionOverlay'
import { MasteredOverlay } from './RewardOverlay'

// Renders the reward moment at the head of the queue, at the app root, one at a time.
export function MomentHost() {
  const active = useUi((u) => u.active)
  if (!active) return null
  if (active.kind === 'evolve') return <EvolutionOverlay from={active.from} to={active.to} />
  if (active.kind === 'mastered') return <MasteredOverlay />
  return null
}
