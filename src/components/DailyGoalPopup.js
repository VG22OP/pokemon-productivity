import { useEffect, useRef } from 'react'
import { Animated, StyleSheet, View } from 'react-native'
import { Ionicons } from '@expo/vector-icons'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { useUi } from '../store/ui'
import { useGame, useDerived } from '../store/game'
import { useAccount } from '../store/account'
import { stopDailyGoalMusic } from '../services/celebration'
import { useTheme } from '../theme/ThemeContext'
import { motion, radius } from '../theme/tokens'
import { Avatar } from './ui/Avatar'
import { AppText } from './ui/AppText'
import { PressableScale } from './ui/PressableScale'
import { Sparkles } from './ui/Sparkles'
import { Fireworks } from './ui/Fireworks'

const selectAvatar = (s) => s.settings.avatar
const selectUsername = (s) => s.profile?.username

// Shown for as long as the daily-goal song plays: the trainer's own picture and name, the song status,
// and one clear press-to-stop control. Pressing anywhere on the card stops the music and closes it.
// The rise (spring) and the picture's pop-in run on different clocks so the card does not move as one block.
export function DailyGoalPopup() {
  const insets = useSafeAreaInsets()
  const { c, h } = useTheme()
  const playing = useUi((s) => s.music)
  const avatar = useGame(selectAvatar)
  const { line, stage } = useDerived()
  const username = useAccount(selectUsername)
  const card = useRef(new Animated.Value(0)).current
  const pic = useRef(new Animated.Value(0)).current

  useEffect(() => {
    if (!playing) return
    card.setValue(0)
    pic.setValue(0)
    Animated.parallel([
      Animated.timing(card, { toValue: 1, duration: 420, easing: motion.ease.spring, useNativeDriver: true }),
      Animated.timing(pic, { toValue: 1, duration: 650, delay: 160, easing: motion.ease.out, useNativeDriver: true }),
    ]).start()
  }, [playing, card, pic])

  if (!playing) return null
  return (
    <View pointerEvents="box-none" style={[StyleSheet.absoluteFill, styles.root, { paddingBottom: insets.bottom + 90 }]}>
      <Fireworks accent={h.accent} />
      <Animated.View
        style={{
          opacity: card,
          transform: [{ translateY: card.interpolate({ inputRange: [0, 1], outputRange: [40, 0] }) }, { scale: card.interpolate({ inputRange: [0, 1], outputRange: [0.94, 1] }) }],
        }}
      >
        <PressableScale onPress={stopDailyGoalMusic} label={`Daily goal complete${username ? `, ${username}` : ''}. Song playing. Press to stop.`} scaleTo={0.98}>
          <View style={[styles.card, { backgroundColor: c.inverse, borderColor: h.accent }]}>
            <Animated.View style={{ opacity: pic, transform: [{ scale: pic.interpolate({ inputRange: [0, 1], outputRange: [0.5, 1] }) }] }}>
              <View>
                <Sparkles count={10} radius={72} color={h.accent} />
                <Sparkles count={8} radius={92} color="#FFFFFF" mode="twinkle" />
                <Avatar id={avatar ?? line?.ids[stage]} size={104} ring={h.accent} />
              </View>
            </Animated.View>
            <AppText role="hud" style={{ color: h.accent }}>
              Daily goal complete
            </AppText>
            <AppText role="title" tone="onInverse" fit style={{ textAlign: 'center' }}>
              {username ? `@${username}` : 'Trainer'}
            </AppText>
            <View style={styles.status}>
              <Ionicons name="musical-notes" size={15} color={h.accent} />
              <AppText role="label" tone="onInverse">
                Playing song
              </AppText>
            </View>
            <View style={[styles.stop, { backgroundColor: h.accent }]}>
              <Ionicons name="stop" size={14} color="#FFFFFF" />
              <AppText role="label" style={{ color: '#FFFFFF' }}>
                Press to stop
              </AppText>
            </View>
          </View>
        </PressableScale>
      </Animated.View>
    </View>
  )
}

const styles = StyleSheet.create({
  root: { zIndex: 45, alignItems: 'center', justifyContent: 'flex-end', paddingHorizontal: 20 },
  card: { width: 280, alignItems: 'center', gap: 10, paddingVertical: 22, paddingHorizontal: 20, borderRadius: radius.panel, borderWidth: 1.5 },
  status: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  stop: { flexDirection: 'row', alignItems: 'center', gap: 8, height: 44, paddingHorizontal: 20, borderRadius: radius.pill, marginTop: 6 },
})
