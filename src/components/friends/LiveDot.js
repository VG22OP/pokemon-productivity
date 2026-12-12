import { useEffect, useRef } from 'react'
import { Animated, StyleSheet, View } from 'react-native'
import { useReducedMotion } from '../../hooks/useReducedMotion'
import { motion } from '../../theme/tokens'

// The "live now" dot. Active (a focus session): the dot breathes on a 1.6 s beat while a ring ripples out on a
// slower 2.3 s one, so the two never move in step. Calm (a break): no ring, and a long 2.8 s breath, resting.
// Reduced motion: the dot holds still.
export function LiveDot({ color, calm = false }) {
  const reduced = useReducedMotion()
  const dot = useRef(new Animated.Value(0)).current
  const ring = useRef(new Animated.Value(0)).current

  useEffect(() => {
    if (reduced) return
    const [inhale, exhale] = calm ? [1200, 1600] : [700, 900]
    const loops = [
      Animated.loop(
        Animated.sequence([
          Animated.timing(dot, { toValue: 1, duration: inhale, easing: motion.ease.out, useNativeDriver: true }),
          Animated.timing(dot, { toValue: 0, duration: exhale, easing: motion.ease.in, useNativeDriver: true }),
        ]),
      ),
    ]
    if (!calm) loops.push(Animated.loop(Animated.timing(ring, { toValue: 1, duration: 2300, easing: motion.ease.out, useNativeDriver: true })))
    loops.forEach((l) => l.start())
    return () => loops.forEach((l) => l.stop())
  }, [reduced, calm, dot, ring])

  return (
    <View style={styles.box}>
      {calm ? null : (
        <Animated.View
          style={[
            styles.ring,
            { borderColor: color, opacity: ring.interpolate({ inputRange: [0, 1], outputRange: [0.7, 0] }), transform: [{ scale: ring.interpolate({ inputRange: [0, 1], outputRange: [0.6, 1.9] }) }] },
          ]}
        />
      )}
      <Animated.View
        style={[
          styles.dot,
          { backgroundColor: color, opacity: calm ? dot.interpolate({ inputRange: [0, 1], outputRange: [0.55, 0.9] }) : 1, transform: [{ scale: dot.interpolate({ inputRange: [0, 1], outputRange: [0.85, 1.1] }) }] },
        ]}
      />
    </View>
  )
}

const styles = StyleSheet.create({
  box: { width: 10, height: 10, alignItems: 'center', justifyContent: 'center' },
  ring: { position: 'absolute', width: 10, height: 10, borderRadius: 5, borderWidth: 1.5 },
  dot: { width: 8, height: 8, borderRadius: 4 },
})
