import { useDerived } from '../store/game'
import { useUi, heldEvolution } from '../store/ui'

// The shown stage lags behind the real one until the evolution moment has played.
export function usePokemon() {
  const derived = useDerived()
  const ui = useUi()
  const held = heldEvolution(ui)
  const stage = held ? held.from : derived.stage
  return { ...derived, stage, name: derived.line?.names[stage] ?? '', spriteId: derived.line?.ids[stage] }
}
