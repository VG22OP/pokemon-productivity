import { useDerived } from '../store/game'
import { useUi, heldEvolution } from '../store/ui'
import { XP_PER_LEVEL, levelFor } from '../data/pokemon'

// What the screen shows can lag behind what is saved: the evolved form waits for its moment,
// and fresh EXP waits for the attack to finish (ui.heldXp). The saved values are never held back.
export function usePokemon() {
  const derived = useDerived()
  // narrow subscriptions: toasts and other UI changes must not re-render the Focus screen
  const heldXp = useUi((u) => u.heldXp)
  const held = useUi(heldEvolution)
  const stage = held ? held.from : derived.stage
  const shownXp = Math.max(0, derived.xp - heldXp)
  return {
    ...derived,
    level: levelFor(shownXp),
    xpIntoLevel: shownXp % XP_PER_LEVEL,
    stage,
    name: derived.line?.names[stage] ?? '',
    spriteId: derived.line?.ids[stage],
  }
}
