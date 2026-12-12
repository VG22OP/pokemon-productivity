import { useMemo } from 'react'
import { useShallow } from 'zustand/react/shallow'
import { useGame } from '../store/game'
import { ACHIEVEMENTS } from '../data/achievements'
import { achievementStats, phasesFor, mergePhases, unlockedFrameIds } from '../logic/achievements'

// Achievement progress, shared by the Profile screen and the desktop achievements panel.
// Measured on this device's game record, the same one the saved phases come from. Subscribes only to the fields
// achievements read, so a ticking timer never re-renders the panel.
export function useAchievements() {
  const { log, dex, roster, partner, mastered, saved, wearing } = useGame(
    useShallow((s) => ({ log: s.log, dex: s.dex, roster: s.roster, partner: s.partner, mastered: s.mastered, saved: s.achievements, wearing: s.settings.frame })),
  )
  const stats = useMemo(() => achievementStats({ log, dex, roster, partner, mastered }), [log, dex, roster, partner, mastered])
  const phases = useMemo(() => mergePhases(saved, phasesFor(stats)), [saved, stats])
  const done = ACHIEVEMENTS.filter((a) => phases[a.id] >= a.phases.length).length
  return { stats, phases, wearing, done, total: ACHIEVEMENTS.length, framesEarned: unlockedFrameIds(phases).length - 1 }
}
