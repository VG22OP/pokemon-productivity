import { useEffect, useRef } from 'react'
import { Animated, Easing, StyleSheet, View } from 'react-native'
import Svg, { ClipPath, Defs, Polygon, Polyline } from 'react-native-svg'
import { motion } from '../../theme/tokens'
import { ShieldArt } from '../ui/ShieldEmblem'

// Pieces of the league-up moment (LeagueUpOverlay.js). Everything is drawn in the shield's own 100×120 box,
// scaled to `width`, so the cracks and shards line up with the emblem underneath.

const IMPACT = [52, 54] // where the shield gives way
const SHARDS = [
  [IMPACT, [0, 0], [50, 0]],
  [IMPACT, [50, 0], [100, 0], [100, 30]],
  [IMPACT, [100, 30], [100, 75]],
  [IMPACT, [100, 75], [100, 120], [62, 120]],
  [IMPACT, [62, 120], [20, 120]],
  [IMPACT, [20, 120], [0, 120], [0, 72]],
  [IMPACT, [0, 72], [0, 0]],
]
const CRACKS = ['52,54 44,40 47,30 38,18', '52,54 66,62 71,77 86,85', '52,54 50,70 58,84 54,101']
const pts = (list) => list.map(([x, y]) => `${x},${y}`).join(' ')

// Hairline cracks that appear one by one (`step` 0–3) across the old shield.
export function Cracks({ width, step }) {
  return (
    <Svg width={width} height={width * 1.2} viewBox="0 0 100 120" style={StyleSheet.absoluteFill}>
      {CRACKS.slice(0, step).map((line) => [
        <Polyline key={`${line}-d`} points={line} fill="none" stroke="rgba(0, 0, 0, 0.45)" strokeWidth={3.4} strokeLinejoin="round" strokeLinecap="round" />,
        <Polyline key={line} points={line} fill="none" stroke="#FFFFFF" strokeWidth={1.6} strokeLinejoin="round" strokeLinecap="round" opacity={0.9} />,
      ])}
    </Svg>
  )
}

// One piece of the old shield: the emblem clipped to a polygon, flying out from the impact point along its
// own line, spinning, falling under gravity and fading. Each shard has its own reach, spin and speed.
function Shard({ points, index, league, width }) {
  const v = useRef(new Animated.Value(0)).current
  const cx = points.reduce((n, p) => n + p[0], 0) / points.length
  const cy = points.reduce((n, p) => n + p[1], 0) / points.length
  const dx = cx - IMPACT[0]
  const dy = cy - IMPACT[1]
  const len = Math.hypot(dx, dy) || 1
  const reach = 120 + ((index * 37) % 70)
  const spin = (index % 2 ? 1 : -1) * (25 + ((index * 17) % 45))
  const duration = 520 + ((index * 41) % 240)

  useEffect(() => {
    Animated.timing(v, { toValue: 1, duration, easing: motion.ease.out, useNativeDriver: true }).start()
  }, [v, duration])

  const x = (dx / len) * reach
  const y = (dy / len) * reach
  return (
    <Animated.View
      style={[
        StyleSheet.absoluteFill,
        {
          opacity: v.interpolate({ inputRange: [0, 0.65, 1], outputRange: [1, 1, 0] }),
          transformOrigin: `${cx}% ${(cy / 120) * 100}%`,
          transform: [
            { translateX: v.interpolate({ inputRange: [0, 1], outputRange: [0, x] }) },
            { translateY: v.interpolate({ inputRange: [0, 0.5, 1], outputRange: [0, y * 0.6, y + 90] }) }, // gravity
            { rotate: v.interpolate({ inputRange: [0, 1], outputRange: ['0deg', `${spin}deg`] }) },
          ],
        },
      ]}
    >
      <Svg width={width} height={width * 1.2} viewBox="0 0 100 120">
        <Defs>
          <ClipPath id={`shard-${index}`}>
            <Polygon points={pts(points)} />
          </ClipPath>
        </Defs>
        <ShieldArt league={league} clipPath={`url(#shard-${index})`} />
      </Svg>
    </Animated.View>
  )
}

export function ShieldShards({ league, width }) {
  return (
    <View style={{ width, height: width * 1.2 }} pointerEvents="none">
      {SHARDS.map((points, i) => (
        <Shard key={i} points={points} index={i} league={league} width={width} />
      ))}
    </View>
  )
}

// The burst at the moment of breaking: a white flash (380 ms) and a slower shockwave ring (600 ms).
export function Burst({ size }) {
  const flash = useRef(new Animated.Value(0)).current
  const wave = useRef(new Animated.Value(0)).current
  useEffect(() => {
    Animated.timing(flash, { toValue: 1, duration: 380, easing: motion.ease.out, useNativeDriver: true }).start()
    Animated.timing(wave, { toValue: 1, duration: 600, easing: motion.ease.out, useNativeDriver: true }).start()
  }, [flash, wave])
  const circle = { position: 'absolute', width: size, height: size, borderRadius: size / 2 }
  return (
    <View style={[StyleSheet.absoluteFill, { alignItems: 'center', justifyContent: 'center' }]} pointerEvents="none">
      <Animated.View
        style={[
          circle,
          {
            backgroundColor: '#FFFFFF',
            opacity: flash.interpolate({ inputRange: [0, 1], outputRange: [0.95, 0] }),
            transform: [{ scale: flash.interpolate({ inputRange: [0, 1], outputRange: [0.2, 2.2] }) }],
          },
        ]}
      />
      <Animated.View
        style={[
          circle,
          {
            borderWidth: 3,
            borderColor: '#FFFFFF',
            opacity: wave.interpolate({ inputRange: [0, 1], outputRange: [0.9, 0] }),
            transform: [{ scale: wave.interpolate({ inputRange: [0, 1], outputRange: [0.4, 2.8] }) }],
          },
        ]}
      />
    </View>
  )
}

// Light rays behind the new shield, in its colour: they fade in (400 ms) and turn slowly for as long as the
// moment is up. A constant spin is continuous motion, so it alone runs at an even speed.
export function LightRays({ color, size, reduced }) {
  const show = useRef(new Animated.Value(0)).current
  const turn = useRef(new Animated.Value(0)).current
  useEffect(() => {
    Animated.timing(show, { toValue: 1, duration: 400, easing: motion.ease.out, useNativeDriver: true }).start()
    if (reduced) return
    const spin = Animated.loop(Animated.timing(turn, { toValue: 1, duration: 14000, easing: Easing.linear, useNativeDriver: true }))
    spin.start()
    return () => spin.stop()
  }, [show, turn, reduced])
  const r = size / 2
  const wedges = Array.from({ length: 10 }, (_, i) => {
    const a = (Math.PI * 2 * i) / 10
    const b = a + Math.PI / 20
    return `${r},${r} ${r + Math.cos(a) * r},${r + Math.sin(a) * r} ${r + Math.cos(b) * r},${r + Math.sin(b) * r}`
  })
  return (
    <Animated.View
      pointerEvents="none"
      style={{
        position: 'absolute',
        width: size,
        height: size,
        opacity: show,
        transform: [{ rotate: turn.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '360deg'] }) }],
      }}
    >
      <Svg width={size} height={size}>
        {wedges.map((points) => (
          <Polygon key={points} points={points} fill={color} opacity={0.16} />
        ))}
      </Svg>
    </Animated.View>
  )
}
