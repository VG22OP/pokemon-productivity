import { useEffect, useRef } from 'react'
import { Animated, StyleSheet, View } from 'react-native'
import { Ionicons } from '@expo/vector-icons'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { useUi } from '../store/ui'
import { useGame, setMode, startTimer, nextBreakMode } from '../store/game'
import { stopAlarm } from '../services/alarm'
import { useTheme } from '../theme/ThemeContext'
import { motion } from '../theme/tokens'
import { AppText } from './ui/AppText'
import { Button } from './ui/Button'

const TEXT = {
  focus: { title: 'Focus complete', caption: 'Time for a break. Your Pokémon earned its rest.' },
  short: { title: 'Break is over', caption: 'Ready for the next focus session?' },
  long: { title: 'Long break is over', caption: 'Rested up. Ready to focus again?' },
}

const selectAlarm = (s) => s.alarm
const selectRunning = (s) => s.timer.running

// While the alarm rings (services/alarm.js): a card above the tab bar with a ringing bell, what ended,
// "Stop" and the natural next step (start the break, or the next focus). Anything you tap stops the ring.
export function AlarmCard() {
  const insets = useSafeAreaInsets()
  const { c, h } = useTheme()
  const alarm = useUi(selectAlarm)
  const running = useGame(selectRunning) // auto break may already have started the next timer
  const enter = useRef(new Animated.Value(0)).current
  const ring = useRef(new Animated.Value(0)).current

  useEffect(() => {
    if (!alarm) return
    enter.setValue(0)
    Animated.timing(enter, { toValue: 1, duration: 360, easing: motion.ease.spring, useNativeDriver: true }).start()
    // the bell shakes in bursts, like an alarm clock
    const shake = Animated.loop(
      Animated.sequence([
        ...[1, -1, 1, -1, 1, 0].map((v) => Animated.timing(ring, { toValue: v, duration: 70, useNativeDriver: true })),
        Animated.delay(500),
      ]),
    )
    shake.start()
    return () => shake.stop()
  }, [alarm, enter, ring])

  if (!alarm) return null
  const text = TEXT[alarm.mode] ?? TEXT.focus
  const next = alarm.mode === 'focus' ? nextBreakMode() : 'focus'
  const nextLabel = next === 'focus' ? 'Start focus' : next === 'long' ? 'Start long break' : 'Start break'
  const startNext = () => {
    stopAlarm()
    setMode(next)
    startTimer()
  }

  return (
    <Animated.View
      accessibilityRole="alert"
      accessibilityLabel={`${text.title}. ${text.caption}`}
      style={[
        styles.card,
        {
          bottom: insets.bottom + 88,
          backgroundColor: c.surface,
          borderColor: h.accent,
          opacity: enter,
          transform: [{ translateY: enter.interpolate({ inputRange: [0, 1], outputRange: [40, 0] }) }],
        },
      ]}
    >
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
        <Animated.View style={[styles.bell, { backgroundColor: h.accent, transform: [{ rotate: ring.interpolate({ inputRange: [-1, 1], outputRange: ['-18deg', '18deg'] }) }] }]}>
          <Ionicons name="alarm" size={26} color="#FFFFFF" />
        </Animated.View>
        <View style={{ flex: 1, gap: 2 }}>
          <AppText role="heading" fit>
            {text.title}
          </AppText>
          <AppText role="caption" tone="ink2">
            {text.caption}
          </AppText>
        </View>
      </View>
      <View style={{ flexDirection: 'row', gap: 10 }}>
        <Button title="Stop" icon="stop" variant="secondary" shape="rounded" onPress={stopAlarm} containerStyle={{ flex: 1 }} />
        {!running && <Button title={nextLabel} icon="play" shape="rounded" feedback="select" onPress={startNext} containerStyle={{ flex: 1.4 }} />}
      </View>
    </Animated.View>
  )
}

const styles = StyleSheet.create({
  card: { position: 'absolute', left: 16, right: 16, zIndex: 80, elevation: 12, borderRadius: 22, borderWidth: 1.5, padding: 16, gap: 14 },
  bell: { width: 52, height: 52, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
})
