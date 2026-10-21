import * as Haptics from 'expo-haptics'
import { playSfx, playCry } from './audio'

// One vocabulary of feedback so every interaction of the same weight feels the same.
// Sounds are reserved for meaningful moments; plain taps get a haptic only.
const safe = (p) => p?.catch?.(() => {})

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
  locked: () => {
    safe(Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning))
    playSfx('locked')
  },
}
