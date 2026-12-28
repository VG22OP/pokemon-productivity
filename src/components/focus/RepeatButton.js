import { useEffect, useRef } from 'react'
import { Animated, StyleSheet } from 'react-native'
import { Ionicons } from '@expo/vector-icons'
import { useTheme } from '../../theme/ThemeContext'
import { motion } from '../../theme/tokens'
import { useReducedMotion } from '../../hooks/useReducedMotion'
import { PressableScale } from '../ui/PressableScale'

// Continue, "once more" (store/game.js toggleRepeat): armed, the running session starts again by itself when it ends,
// with no alarm and no attack. An icon-only toggle. Arming it moves in three parts at their own pace: the accent
// fills, the arrows nudge forward, and a ring leaves the button. Disarming only drains the fill, faster.
export function RepeatButton({ armed, onPress, size }) {
  const { c, h } = useTheme()
  const reduced = useReducedMotion()
  const fill = useRef(new Animated.Value(armed ? 1 : 0)).current
  const nudge = useRef(new Animated.Value(0)).current
  const ring = useRef(new Animated.Value(0)).current
  const was = useRef(armed)

  useEffect(() => {
    if (was.current === armed) return
    was.current = armed
    const to = (value, toValue, duration, easing) => Animated.timing(value, { toValue, duration: reduced ? 0 : duration, easing, useNativeDriver: true })
    to(fill, armed ? 1 : 0, armed ? motion.duration.enter : motion.duration.exit, motion.ease.out).start()
    if (!armed || reduced) return
    nudge.setValue(0)
    ring.setValue(0)
    to(nudge, 1, 560, motion.ease.spring).start()
    to(ring, 1, 440, motion.ease.out).start()
  }, [armed, reduced, fill, nudge, ring])

  const round = { width: size, height: size, borderRadius: size / 2 }
  return (
    <PressableScale
      onPress={onPress}
      feedback="select"
      label="Continue: run this session once more, without the alarm"
      role="switch"
      accessibilityState={{ checked: armed }}
      aria-checked={armed}
    >
      <Animated.View
        pointerEvents="none"
        style={[
          StyleSheet.absoluteFill,
          round,
          {
            borderWidth: 2,
            borderColor: h.accent,
            opacity: ring.interpolate({ inputRange: [0, 0.2, 1], outputRange: [0, 0.6, 0] }),
            transform: [{ scale: ring.interpolate({ inputRange: [0, 1], outputRange: [1, 1.5] }) }],
          },
        ]}
      />
      <Animated.View style={[round, styles.face, { backgroundColor: c.surface, borderWidth: 1, borderColor: c.lineStrong }]}>
        <Animated.View style={[StyleSheet.absoluteFill, round, { backgroundColor: h.accent, opacity: fill, transform: [{ scale: fill.interpolate({ inputRange: [0, 1], outputRange: [0.6, 1] }) }] }]} />
        <Animated.View style={{ transform: [{ translateX: nudge.interpolate({ inputRange: [0, 0.4, 1], outputRange: [0, 6, 0] }) }] }}>
          <Ionicons name="play-forward" size={22} color={armed ? '#FFFFFF' : c.ink} />
        </Animated.View>
      </Animated.View>
    </PressableScale>
  )
}

const styles = StyleSheet.create({
  face: { alignItems: 'center', justifyContent: 'center' },
})
