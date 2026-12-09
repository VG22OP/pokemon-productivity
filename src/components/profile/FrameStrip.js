import { ScrollView, StyleSheet, View } from 'react-native'
import { Ionicons } from '@expo/vector-icons'
import { setFrame } from '../../store/game'
import { toast } from '../../store/ui'
import { feedback } from '../../services/feedback'
import { FRAMES, TIERS } from '../../data/frames'
import { achievementById } from '../../data/achievements'
import { unlockedFrameIds } from '../../logic/achievements'
import { useTheme } from '../../theme/ThemeContext'
import { radius } from '../../theme/tokens'
import { AppText } from '../ui/AppText'
import { Avatar } from '../ui/Avatar'
import { PressableScale } from '../ui/PressableScale'

const SIZE = 72

// Every frame, worn by the trainer's own picture, from Classic up to the Shiny tier. The one being worn is
// marked and shines; locked frames stay dim with a lock and say which achievement earns them.
export function FrameStrip({ avatarId, equipped, phases }) {
  const { c, h } = useTheme()
  const unlocked = unlockedFrameIds(phases)
  const wearing = equipped ?? 'classic'

  const pick = (frame, open) => {
    if (!open) {
      feedback.locked()
      toast(`Complete ${achievementById(frame.achievement).title} to unlock`)
      return
    }
    if (frame.id === wearing) return
    feedback.select()
    setFrame(frame.id)
    toast(`${frame.name} frame equipped`)
  }

  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 12, paddingVertical: 4 }}>
      {FRAMES.map((frame) => {
        const open = unlocked.includes(frame.id)
        const on = frame.id === wearing
        const tier = TIERS[frame.tier]
        return (
          <PressableScale
            key={frame.id}
            onPress={() => pick(frame, open)}
            label={`${frame.name} frame, ${tier.label}${on ? ', wearing' : open ? '' : ', locked'}`}
            scaleTo={0.96}
          >
            <View style={[styles.item, { borderColor: on ? h.accent : 'transparent', backgroundColor: on ? h.soft : 'transparent' }]}>
              <View style={{ opacity: open ? 1 : 0.4 }}>
                <Avatar id={avatarId} size={SIZE} frame={frame.id} animated={on} />
              </View>
              {!open && (
                <View style={[styles.badge, { backgroundColor: c.inverse }]}>
                  <Ionicons name="lock-closed" size={11} color={c.onInverse} />
                </View>
              )}
              {on && (
                <View style={[styles.badge, { backgroundColor: h.accent }]}>
                  <Ionicons name="checkmark" size={12} color="#FFFFFF" />
                </View>
              )}
              <View style={{ alignItems: 'center', gap: 2, width: SIZE + 12 }}>
                <AppText role="label" fit>
                  {frame.name}
                </AppText>
                <AppText role="hud" style={{ color: tier.ink ?? c.ink3 }} fit>
                  {tier.label}
                </AppText>
              </View>
            </View>
          </PressableScale>
        )
      })}
    </ScrollView>
  )
}

const styles = StyleSheet.create({
  item: { alignItems: 'center', gap: 8, padding: 8, borderRadius: radius.panel, borderWidth: 1.5 },
  badge: { position: 'absolute', top: 4, right: 4, width: 22, height: 22, borderRadius: 11, alignItems: 'center', justifyContent: 'center' },
})
