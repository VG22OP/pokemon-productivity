import { useEffect, useRef } from 'react'
import { Animated, StyleSheet, View } from 'react-native'
import { useReducedMotion } from '../../hooks/useReducedMotion'
import { useTheme } from '../../theme/ThemeContext'
import { motion } from '../../theme/tokens'
import { AppText } from '../ui/AppText'

// "Training" beside a friend who has a focus session running. The dot breathes while the ring around it
// ripples out on a slower beat, so the two never move in step; the pill itself springs in once.
export function TrainingBadge() {
  const { h } = useTheme()
  const reduced = useReducedMotion()
  const enter = useRef(new Animated.Value(0)).current
  const dot = useRef(new Animated.Value(0)).current
  const ring = useRef(new Animated.Value(0)).current

  useEffect(() => {
    Animated.timing(enter, { toValue: 1, duration: 360, easing: motion.ease.spring, useNativeDriver: true }).start()
    if (reduced) return
    const breathe = Animated.loop(
      Animated.sequence([
        Animated.timing(dot, { toValue: 1, duration: 700, easing: motion.ease.out, useNativeDriver: true }),
        Animated.timing(dot, { toValue: 0, duration: 900, easing: motion.ease.in, useNativeDriver: true }),
      ]),
    )
    const ripple = Animated.loop(Animated.timing(ring, { toValue: 1, duration: 2300, easing: motion.ease.out, useNativeDriver: true }))
    breathe.start()
    ripple.start()
    return () => {
      breathe.stop()
      ripple.stop()
    }
  }, [reduced, enter, dot, ring])

  return (
    <Animated.View
      accessibilityLabel="Training now"
      style={[styles.pill, { backgroundColor: h.soft, opacity: enter, transform: [{ scale: enter.interpolate({ inputRange: [0, 1], outputRange: [0.85, 1] }) }] }]}
    >
      <View style={styles.dotBox}>
        <Animated.View
          style={[
            styles.ring,
            { borderColor: h.accent, opacity: ring.interpolate({ inputRange: [0, 1], outputRange: [0.7, 0] }), transform: [{ scale: ring.interpolate({ inputRange: [0, 1], outputRange: [0.6, 1.9] }) }] },
          ]}
        />
        <Animated.View style={[styles.dot, { backgroundColor: h.accent, transform: [{ scale: dot.interpolate({ inputRange: [0, 1], outputRange: [0.85, 1.1] }) }] }]} />
      </View>
      <AppText role="label" style={{ color: h.accentInk }}>
        Training
      </AppText>
    </Animated.View>
  )
}

const styles = StyleSheet.create({
  pill: { flexDirection: 'row', alignItems: 'center', gap: 6, height: 26, paddingHorizontal: 10, borderRadius: 13, alignSelf: 'flex-start' },
  dotBox: { width: 10, height: 10, alignItems: 'center', justifyContent: 'center' },
  ring: { position: 'absolute', width: 10, height: 10, borderRadius: 5, borderWidth: 1.5 },
  dot: { width: 8, height: 8, borderRadius: 4 },
})
