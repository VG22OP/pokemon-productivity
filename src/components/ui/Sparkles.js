import { useEffect, useMemo, useRef } from 'react'
import { Animated, StyleSheet, View } from 'react-native'
import Svg, { Path } from 'react-native-svg'
import { useReducedMotion } from '../../hooks/useReducedMotion'
import { motion } from '../../theme/tokens'

const STAR = 'M12 0C13 8 16 11 24 12C16 13 13 16 12 24C11 16 8 13 0 12C8 11 11 8 12 0Z'

// Four-point sparkles scattered on a ring around the centre.
// mode "burst": one shot that flies outward. mode "twinkle": keeps glinting.
// Every star gets its own size, delay and duration so the group never moves in lockstep.
export function Sparkles({ count = 10, radius = 110, color = '#FFFFFF', mode = 'burst', playKey = 0 }) {
  const reduced = useReducedMotion()
  const stars = useMemo(
    () =>
      Array.from({ length: count }, (_, i) => {
        const angle = (i / count) * Math.PI * 2 + Math.random() * 0.5
        const r = radius * (0.7 + Math.random() * 0.45)
        return {
          x: Math.cos(angle) * r,
          y: Math.sin(angle) * r,
          size: 10 + Math.random() * 12,
          delay: Math.random() * (mode === 'burst' ? 220 : 1400),
          duration: 650 + Math.random() * 500,
        }
      }),
    // a new playKey re-scatters the stars
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [count, radius, mode, playKey],
  )
  const values = useRef([]).current
  stars.forEach((_, i) => (values[i] ??= new Animated.Value(0)))

  useEffect(() => {
    if (reduced) return
    const anims = stars.map((s, i) => {
      values[i].setValue(0)
      const one = Animated.timing(values[i], { toValue: 1, duration: s.duration, delay: s.delay, easing: motion.ease.out, useNativeDriver: true })
      return mode === 'twinkle'
        ? Animated.loop(Animated.sequence([one, Animated.timing(values[i], { toValue: 0, duration: 0, useNativeDriver: true })]))
        : one
    })
    anims.forEach((a) => a.start())
    return () => anims.forEach((a) => a.stop())
  }, [stars, mode, reduced, values])

  if (reduced) return null
  return (
    <View pointerEvents="none" style={[StyleSheet.absoluteFill, { alignItems: 'center', justifyContent: 'center' }]}>
      {stars.map((s, i) => {
        const v = values[i]
        const travel = mode === 'burst' ? 0.35 : 0
        return (
          <Animated.View
            key={`${playKey}-${i}`}
            style={{
              position: 'absolute',
              opacity: v.interpolate({ inputRange: [0, 0.25, 1], outputRange: [0, 1, 0] }),
              transform: [
                { translateX: v.interpolate({ inputRange: [0, 1], outputRange: [s.x * (1 - travel), s.x * (1 + travel)] }) },
                { translateY: v.interpolate({ inputRange: [0, 1], outputRange: [s.y * (1 - travel), s.y * (1 + travel)] }) },
                { scale: v.interpolate({ inputRange: [0, 0.4, 1], outputRange: [0.2, 1, 0.3] }) },
                { rotate: v.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '90deg'] }) },
              ],
            }}
          >
            <Svg width={s.size} height={s.size} viewBox="0 0 24 24">
              <Path d={STAR} fill={color} />
            </Svg>
          </Animated.View>
        )
      })}
    </View>
  )
}
