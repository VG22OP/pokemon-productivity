import { useEffect, useRef } from 'react'
import { Animated, View } from 'react-native'
import { motion } from '../../theme/tokens'

// The reusable attack effects. Each is drawn facing right from the Pokémon's mouth (the parent
// mirrors it when the Pokémon faces left) and runs on its own clocks, so a move reads as several
// things happening at different speeds: a charge, the flight, the impact, the aftermath.
// Which move shows which effect is decided in data/moves.js, never here.
//
// props for every effect: c = [outer, mid, core] colours, reach = px to the target,
// groundDy = px from the mouth down to the ground, fx = the move's effect options, stage = 0..2

export const t = (v, to, duration, easing = motion.ease.out, delay = 0) => Animated.timing(v, { toValue: to, duration, easing, delay, useNativeDriver: true })

// n Animated.Values that stay the same across renders
export const useValues = (n) => useRef(Array.from({ length: n }, () => new Animated.Value(0))).current

// Start animations once on mount; `start` returns an optional cleanup.
export function useOnce(start) {
  useEffect(() => {
    const stop = start()
    return () => stop?.()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
}

// A little deterministic scatter so a re-render never reshuffles an effect mid-flight.
export const jitter = (i, k = 1) => (((i * 9301 + 49297) % 233280) / 233280 - 0.5) * 2 * k

// ---- shared pieces ----
export function Ring({ c, delay = 0, size = 120, ms = 700, filled }) {
  const v = useValues(1)[0]
  useOnce(() => {
    const a = t(v, 1, ms, motion.ease.out, delay)
    a.start()
    return () => a.stop()
  })
  return (
    <Animated.View
      style={{
        position: 'absolute',
        left: -size / 2,
        top: -size / 2,
        width: size,
        height: size,
        borderRadius: size / 2,
        borderWidth: filled ? 0 : 2,
        borderColor: c[0],
        backgroundColor: filled ? c[1] : 'transparent',
        opacity: v.interpolate({ inputRange: [0, 0.2, 1], outputRange: [0, filled ? 0.35 : 0.9, 0] }),
        transform: [{ scale: v.interpolate({ inputRange: [0, 1], outputRange: [0.4, 1.5] }) }],
      }}
    />
  )
}

export function Shape({ kind, size, c, i = 0 }) {
  const w = kind === 'leaf' ? size * 1.2 : size
  const h = kind === 'leaf' ? size * 0.55 : size
  const common = { width: w, height: h }
  if (kind === 'ring') return <View style={{ ...common, borderRadius: size, borderWidth: 1.5, borderColor: c[0], backgroundColor: c[2], opacity: 0.9 }} />
  if (kind === 'leaf') return <View style={{ ...common, backgroundColor: i % 2 ? c[1] : c[0], borderTopLeftRadius: w, borderBottomRightRadius: w }} />
  if (kind === 'stone') return <View style={{ ...common, backgroundColor: i % 2 ? c[1] : c[0], borderRadius: size * 0.28 }} />
  return (
    <View style={{ ...common, borderRadius: size, backgroundColor: c[0], alignItems: 'center', justifyContent: 'center' }}>
      <View style={{ width: size * 0.62, height: size * 0.62, borderRadius: size, backgroundColor: c[1], alignItems: 'center', justifyContent: 'center' }}>
        <View style={{ width: size * 0.3, height: size * 0.3, borderRadius: size, backgroundColor: c[2] }} />
      </View>
    </View>
  )
}
