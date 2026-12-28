import { useRemaining } from '../../hooks/useCountdown'
import { HeadGauge } from '../pokemon/HabitatFx'
import { formatClock } from './TimerDisplay'

// The time left, over the partner's head. It counts by itself, so the habitat around it never re-renders for a second.
export function SessionGauge({ timer, total }) {
  const remaining = useRemaining(timer)
  return <HeadGauge remaining={remaining} total={total} label={formatClock(remaining)} />
}
