import * as Haptics from 'expo-haptics'
import { playSfx, playCry } from './audio'

// One vocabulary of feedback so every interaction of the same weight feels the same.
// Sounds are reserved for meaningful moments; plain taps get a haptic only.
const safe = (p) => p?.catch?.(() => {})

const POKE_HAPTIC = {
  fire: Haptics.ImpactFeedbackStyle.Medium,
  water: Haptics.ImpactFeedbackStyle.Soft,
  grass: Haptics.ImpactFeedbackStyle.Light,
  electric: Haptics.ImpactFeedbackStyle.Rigid,
  rock: Haptics.ImpactFeedbackStyle.Heavy,
  ghost: Haptics.ImpactFeedbackStyle.Soft,
  flying: Haptics.ImpactFeedbackStyle.Light,
  dragon: Haptics.ImpactFeedbackStyle.Heavy,
  psychic: Haptics.ImpactFeedbackStyle.Soft,
  fighting: Haptics.ImpactFeedbackStyle.Rigid,
  dark: Haptics.ImpactFeedbackStyle.Medium,
}

export const feedback = {
  tap: () => safe(Haptics.selectionAsync()),
  select: () => {
    safe(Haptics.selectionAsync())
    playSfx('select')
  },
  cry: (id) => {
    safe(Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light))
    playCry(id)
  },
  // Tapping a Pokémon: its cry, a short type sound under it, and a haptic with the type's weight.
  poke: (type, id) => {
    safe(Haptics.impactAsync(POKE_HAPTIC[type] ?? Haptics.ImpactFeedbackStyle.Light))
    if (type === 'electric') setTimeout(() => safe(Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Rigid)), 90)
    playSfx(`tap-${type}`)
    setTimeout(() => playCry(id), 120)
  },
  catch: () => {
    safe(Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium))
    playSfx('catch')
  },
  levelUp: () => {
    safe(Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success))
    playSfx('levelup')
  },
  victory: () => {
    safe(Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success))
    playSfx('victory')
  },
  quest: () => {
    safe(Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success))
    playSfx('quest')
  },
  evolved: () => {
    safe(Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success))
    playSfx('evolved')
  },
  badge: () => {
    safe(Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success))
    playSfx('badge')
  },
  // Weekly league promotion: the old shield shatters with a heavy hit, then the new one rises.
  leagueBreak: () => {
    safe(Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy))
    playSfx('league-break')
  },
  leagueUp: () => {
    safe(Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success))
    playSfx('league-up')
  },
  locked: () => {
    safe(Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning))
    playSfx('locked')
  },
}
