import { useEffect, useRef } from 'react'
import { Animated, View } from 'react-native'
import { useTheme } from '../../theme/ThemeContext'
import { motion } from '../../theme/tokens'
import { AppText } from '../ui/AppText'

// A gentle hill: one very wide flat ellipse rising from the bottom edge.
// It gives the Pokémon ground to stand on without a hard horizon line.
export function Hill({ width, top }) {
  const { h } = useTheme()
  if (!width) return null
  const w = width * 2.2
  return (
    <View
      pointerEvents="none"
      style={{ position: 'absolute', left: (width - w) / 2, top, width: w, height: w * 0.6, borderRadius: w, backgroundColor: h.soft }}
    />
  )
}

// Training aura: two rings breathing out of the body at offset phases, and a soft core glow.
export function Aura({ size, color }) {
  const a = useRef(new Animated.Value(0)).current
  const b = useRef(new Animated.Value(0)).current
  useEffect(() => {
    const ring = (v, delay) =>
      Animated.loop(
        Animated.sequence([
          Animated.delay(delay),
          Animated.timing(v, { toValue: 1, duration: 1100, easing: motion.ease.out, useNativeDriver: true }),
          Animated.timing(v, { toValue: 0, duration: 0, useNativeDriver: true }),
        ]),
      )
    const loops = [ring(a, 0), ring(b, 550)]
    loops.forEach((l) => l.start())
    return () => loops.forEach((l) => l.stop())
  }, [a, b])

  const ringStyle = (v) => ({
    position: 'absolute',
    width: size,
    height: size,
    borderRadius: size / 2,
    borderWidth: 2,
    borderColor: color,
    opacity: v.interpolate({ inputRange: [0, 0.15, 1], outputRange: [0, 0.7, 0] }),
    transform: [{ scale: v.interpolate({ inputRange: [0, 1], outputRange: [0.6, 1.35] }) }],
  })

  return (
    <View pointerEvents="none" style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, alignItems: 'center', justifyContent: 'center' }}>
      <View style={{ position: 'absolute', width: size * 0.9, height: size * 0.9, borderRadius: size, backgroundColor: color, opacity: 0.12 }} />
      <Animated.View style={ringStyle(a)} />
      <Animated.View style={ringStyle(b)} />
    </View>
  )
}

// Session gauge floating over the partner's head, like an HP bar in battle:
// pixel time-left on top, a small bordered track that drains as the session runs.
// Pops in on a spring when a session starts.
export function HeadGauge({ remaining, total, label }) {
  const { c, h } = useTheme()
  const v = useRef(new Animated.Value(0)).current
  useEffect(() => {
    Animated.timing(v, { toValue: 1, duration: 360, easing: motion.ease.spring, useNativeDriver: true }).start()
  }, [v])
  const left = Math.max(0, Math.min(1, remaining / total))
  return (
    <Animated.View
      pointerEvents="none"
      accessibilityLabel={`${label} remaining`}
      style={{ alignItems: 'center', gap: 3, opacity: v, transform: [{ scale: v.interpolate({ inputRange: [0, 1], outputRange: [0.6, 1] }) }] }}
    >
      <View style={{ paddingHorizontal: 6, paddingVertical: 2, borderRadius: 6, backgroundColor: c.inverse }}>
        <AppText role="hud" tone="onInverse">
          {label}
        </AppText>
      </View>
      <View style={{ width: 64, height: 7, borderRadius: 4, borderWidth: 1.5, borderColor: c.inverse, backgroundColor: c.surface, overflow: 'hidden' }}>
        <View style={{ width: `${left * 100}%`, height: '100%', backgroundColor: h.accent }} />
      </View>
    </Animated.View>
  )
}

// Sleeping "Z z z": three letters drifting up and out on staggered loops.
export function Zzz({ color }) {
  const vs = useRef([0, 1, 2].map(() => new Animated.Value(0))).current
  useEffect(() => {
    const loops = vs.map((v, i) =>
      Animated.loop(
        Animated.sequence([
          Animated.delay(i * 700),
          Animated.timing(v, { toValue: 1, duration: 2100, easing: motion.ease.out, useNativeDriver: true }),
          Animated.timing(v, { toValue: 0, duration: 0, useNativeDriver: true }),
        ]),
      ),
    )
    loops.forEach((l) => l.start())
    return () => loops.forEach((l) => l.stop())
  }, [vs])

  return (
    <View pointerEvents="none" style={{ position: 'absolute', right: -6, top: -8 }}>
      {vs.map((v, i) => (
        <Animated.View
          key={i}
          style={{
            position: 'absolute',
            opacity: v.interpolate({ inputRange: [0, 0.2, 0.8, 1], outputRange: [0, 1, 1, 0] }),
            transform: [
              { translateX: v.interpolate({ inputRange: [0, 1], outputRange: [0, 22] }) },
              { translateY: v.interpolate({ inputRange: [0, 1], outputRange: [0, -36] }) },
              { scale: v.interpolate({ inputRange: [0, 1], outputRange: [0.7, 1.3] }) },
            ],
          }}
        >
          <AppText role="hudLarge" style={{ color }}>
            Z
          </AppText>
        </Animated.View>
      ))}
    </View>
  )
}
