import { useEffect, useMemo, useRef } from 'react'
import { Animated, StyleSheet, View } from 'react-native'
import { useReducedMotion } from '../../hooks/useReducedMotion'
import { motion } from '../../theme/tokens'

// Fireworks over the upper part of the screen. Every burst has its own spot, size, colour, speed and
// pause, so the bursts overlap and never go off in lockstep. A burst is one 0→1 value that drives all of
// its sparks on the native thread: sparks fly out (ease-out), sag a little with gravity, shrink and fade.
const SPARKS = 12
const BURSTS = [
  { x: 0.2, y: 0.16, delay: 0, duration: 1500, pause: 900, radius: 74, color: null },
  { x: 0.8, y: 0.24, delay: 450, duration: 1750, pause: 600, radius: 88, color: '#FFD84D' },
  { x: 0.5, y: 0.1, delay: 950, duration: 1400, pause: 1200, radius: 62, color: '#FFFFFF' },
  { x: 0.32, y: 0.36, delay: 1400, duration: 1900, pause: 800, radius: 78, color: '#FF7AA8' },
  { x: 0.7, y: 0.42, delay: 1900, duration: 1550, pause: 1000, radius: 66, color: null },
]

function Burst({ spec, accent }) {
  const v = useRef(new Animated.Value(0)).current
  const color = spec.color ?? accent
  // each spark gets a slightly different reach and size so a burst is not a perfect ring
  const sparks = useMemo(
    () =>
      Array.from({ length: SPARKS }, (_, i) => {
        const angle = (i / SPARKS) * Math.PI * 2 + (i % 2) * 0.12
        const reach = spec.radius * (0.72 + ((i * 37) % 28) / 100)
        return { dx: Math.cos(angle) * reach, dy: Math.sin(angle) * reach + 16, size: 4 + (i % 3) * 1.5 }
      }),
    [spec.radius],
  )

  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.delay(spec.delay),
        Animated.timing(v, { toValue: 1, duration: spec.duration, easing: motion.ease.out, useNativeDriver: true }),
        Animated.timing(v, { toValue: 0, duration: 0, useNativeDriver: true }),
        Animated.delay(spec.pause),
      ]),
    )
    loop.start()
    return () => loop.stop()
  }, [v, spec])

  const flash = { opacity: v.interpolate({ inputRange: [0, 0.08, 0.3], outputRange: [0, 0.9, 0] }), transform: [{ scale: v.interpolate({ inputRange: [0, 0.3], outputRange: [0.4, 2.6] }) }] }
  return (
    <View style={[styles.burst, { left: `${spec.x * 100}%`, top: `${spec.y * 100}%` }]} pointerEvents="none">
      <Animated.View style={[styles.flash, { backgroundColor: color }, flash]} />
      {sparks.map((s, i) => (
        <Animated.View
          key={i}
          style={{
            position: 'absolute',
            width: s.size,
            height: s.size,
            borderRadius: s.size / 2,
            backgroundColor: i % 4 === 0 ? '#FFFFFF' : color,
            opacity: v.interpolate({ inputRange: [0, 0.05, 0.6, 1], outputRange: [0, 1, 1, 0] }),
            transform: [
              { translateX: v.interpolate({ inputRange: [0, 1], outputRange: [0, s.dx] }) },
              { translateY: v.interpolate({ inputRange: [0, 1], outputRange: [0, s.dy] }) },
              { scale: v.interpolate({ inputRange: [0, 1], outputRange: [1, 0.35] }) },
            ],
          }}
        />
      ))}
    </View>
  )
}

export function Fireworks({ accent = '#FFFFFF' }) {
  const reduced = useReducedMotion()
  if (reduced) return null // celebration still shows; the moving fireworks are skipped
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      {BURSTS.map((spec, i) => (
        <Burst key={i} spec={spec} accent={accent} />
      ))}
    </View>
  )
}

const styles = StyleSheet.create({
  burst: { position: 'absolute', width: 0, height: 0, alignItems: 'center', justifyContent: 'center' },
  flash: { position: 'absolute', width: 26, height: 26, borderRadius: 13 },
})
