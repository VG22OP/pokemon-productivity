import { memo, useEffect, useRef } from 'react'
import { Animated, StyleSheet, View } from 'react-native'
import Svg, { Circle, Defs, G, LinearGradient, Path, Polygon, Rect, Stop } from 'react-native-svg'
import { Ionicons } from '@expo/vector-icons'
import { frameById, TIERS } from '../../data/frames'
import { useTheme } from '../../theme/ThemeContext'
import { useReducedMotion } from '../../hooks/useReducedMotion'
import { motion } from '../../theme/tokens'

// The frame drawn round a trainer's picture (data/frames.js). Everything is laid out in a 100×100 box: a
// sharp-cornered square whose band is FRAME.band thick, so the picture sits in the inner square (FRAME.radius
// would round the corners, kept concentric as inner = outer − band). The metal band is a swept gradient (a premium border, never
// a fill), with a bevel highlight and an inner hairline; the tier adds the rest:
//   Bronze: corner studs · Silver: + edge rivets · Gold: + corner filigree and crest gems
//   Purple: faceted corner gems, a winged crest and a breathing inner glow · Shiny: a prismatic band, a glint
//   that sweeps across every few seconds and twinkling corner stars.
// Small sizes (rows) keep the band and drop the fine work; only `animated` frames move.
export const FRAME = { radius: 0, band: 11 }
export const innerInset = (size) => (FRAME.band / 100) * size
export const innerRadius = (size) => (Math.max(0, FRAME.radius - FRAME.band) / 100) * size

// rectangle inset `i` from the box edge, with the corner radius that stays concentric at that inset
const rr = (i) => {
  const r = Math.max(0, FRAME.radius - i)
  const a = i
  const b = 100 - i
  if (r === 0) return `M${a} ${a}H${b}V${b}H${a}Z`
  return `M${a + r} ${a}H${b - r}A${r} ${r} 0 0 1 ${b} ${a + r}V${b - r}A${r} ${r} 0 0 1 ${b - r} ${b}H${a + r}A${r} ${r} 0 0 1 ${a} ${b - r}V${a + r}A${r} ${r} 0 0 1 ${a + r} ${a}Z`
}
const ring = (outer, inner) => `${rr(outer)} ${rr(inner)}`
const CORNERS = [0, 90, 180, 270] // ornaments are drawn for the top-left corner and turned round the centre

let uid = 0

function CornerOrnament({ t, rank }) {
  if (rank >= 4) {
    // a faceted gem: a diamond with a lit facet
    return (
      <G>
        <Polygon points="7,2.6 11.4,7 7,11.4 2.6,7" fill={t.gem} stroke={t.rim} strokeWidth={0.6} />
        <Polygon points="7,2.6 11.4,7 7,7" fill="#FFFFFF" opacity={0.45} />
      </G>
    )
  }
  return <Circle cx={6.8} cy={6.8} r={2.3} fill={t.ornament} stroke={t.rim} strokeWidth={0.6} />
}

function Twinkle({ left, top, size, delay, duration }) {
  const v = useRef(new Animated.Value(0)).current
  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.delay(delay),
        Animated.timing(v, { toValue: 1, duration: duration / 2, easing: motion.ease.out, useNativeDriver: true }),
        Animated.timing(v, { toValue: 0, duration: duration / 2, easing: motion.ease.in, useNativeDriver: true }),
      ]),
    )
    loop.start()
    return () => loop.stop()
  }, [v, delay, duration])
  return (
    <Animated.View style={{ position: 'absolute', left, top, width: size, height: size, opacity: v, transform: [{ scale: v.interpolate({ inputRange: [0, 1], outputRange: [0.4, 1] }) }] }}>
      <Svg width={size} height={size} viewBox="0 0 24 24">
        <Path d="M12 0C13 8 16 11 24 12C16 13 13 16 12 24C11 16 8 13 0 12C8 11 11 8 12 0Z" fill="#FFFFFF" />
      </Svg>
    </Animated.View>
  )
}

// A soft band of light that sweeps across the whole tile every few seconds: the Shiny tier's holo shine.
function Glint({ size }) {
  const v = useRef(new Animated.Value(0)).current
  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(v, { toValue: 1, duration: 900, easing: motion.ease.inOut, useNativeDriver: true }),
        Animated.delay(2300),
        Animated.timing(v, { toValue: 0, duration: 0, useNativeDriver: true }),
      ]),
    )
    loop.start()
    return () => loop.stop()
  }, [v])
  return (
    <View pointerEvents="none" style={[StyleSheet.absoluteFill, { borderRadius: (FRAME.radius / 100) * size, overflow: 'hidden' }]}>
      <Animated.View
        style={{
          position: 'absolute',
          top: -size * 0.3,
          width: size * 0.26,
          height: size * 1.6,
          backgroundColor: '#FFFFFF',
          opacity: 0.26,
          transform: [{ translateX: v.interpolate({ inputRange: [0, 1], outputRange: [-size * 0.4, size * 1.15] }) }, { rotate: '20deg' }],
        }}
      />
    </View>
  )
}

// The Purple tier's inner glow, breathing slowly when animated.
function Glow({ size, color, animated }) {
  const v = useRef(new Animated.Value(animated ? 0 : 0.7)).current
  useEffect(() => {
    if (!animated) return
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(v, { toValue: 1, duration: 1600, easing: motion.ease.inOut, useNativeDriver: true }),
        Animated.timing(v, { toValue: 0.35, duration: 1600, easing: motion.ease.inOut, useNativeDriver: true }),
      ]),
    )
    loop.start()
    return () => loop.stop()
  }, [v, animated])
  const inset = innerInset(size) - 1
  return (
    <Animated.View
      pointerEvents="none"
      style={{ position: 'absolute', left: inset, top: inset, right: inset, bottom: inset, borderRadius: innerRadius(size), borderWidth: Math.max(1.5, size * 0.025), borderColor: color, opacity: v }}
    />
  )
}

export const FrameArt = memo(function FrameArt({ frameId, size, animated = false }) {
  const { c } = useTheme()
  const reduced = useReducedMotion()
  const ids = useRef(null)
  if (!ids.current) ids.current = { metal: `metal${++uid}`, bevel: `bevel${uid}` }
  const frame = frameById(frameId) ?? frameById('classic')
  const t = TIERS[frame.tier]
  const moving = animated && !reduced

  if (t.rank === 0) {
    return (
      <Svg width={size} height={size} viewBox="0 0 100 100" style={StyleSheet.absoluteFill} pointerEvents="none">
        <Path d={ring(0.75, FRAME.band)} fill={c.surface} fillRule="evenodd" />
        <Path d={rr(0.75)} fill="none" stroke={c.lineStrong} strokeWidth={1.5} />
        <Path d={rr(FRAME.band - 0.4)} fill="none" stroke={c.line} strokeWidth={0.8} />
      </Svg>
    )
  }

  const fine = size >= 48 // corner work and rivets
  const crest = size >= 64 && frame.icon // the plaque with the achievement's icon
  const iconSize = Math.round(size * 0.085)
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      <Svg width={size} height={size} viewBox="0 0 100 100">
        <Defs>
          <LinearGradient id={ids.current.metal} x1="0" y1="0" x2="1" y2="1">
            {t.stops.map((color, i) => (
              <Stop key={i} offset={i / (t.stops.length - 1)} stopColor={color} />
            ))}
          </LinearGradient>
          <LinearGradient id={ids.current.bevel} x1="0" y1="0" x2="1" y2="1">
            <Stop offset="0" stopColor="#FFFFFF" stopOpacity={0.75} />
            <Stop offset="0.5" stopColor="#FFFFFF" stopOpacity={0} />
            <Stop offset="1" stopColor="#000000" stopOpacity={0.35} />
          </LinearGradient>
        </Defs>
        <Path d={ring(0, FRAME.band)} fill={t.rim} fillRule="evenodd" />
        <Path d={ring(1.6, FRAME.band - 1.6)} fill={`url(#${ids.current.metal})`} fillRule="evenodd" />
        <Path d={rr(1.9)} fill="none" stroke={`url(#${ids.current.bevel})`} strokeWidth={0.9} />
        <Path d={rr(FRAME.band - 1.6)} fill="none" stroke={t.rim} strokeWidth={1.2} opacity={0.85} />
        <Path d={rr(FRAME.band - 0.4)} fill="none" stroke={t.light} strokeWidth={0.7} opacity={0.85} />

        {fine && t.rank >= 2 && (
          <G>
            {[
              [50, 5.6],
              [50, 94.4],
              [5.6, 50],
              [94.4, 50],
            ].map(([x, y]) => (
              <Circle key={`${x}-${y}`} cx={x} cy={y} r={1.4} fill={t.light} stroke={t.rim} strokeWidth={0.4} />
            ))}
          </G>
        )}
        {fine && t.rank >= 3 &&
          CORNERS.map((deg) => (
            <G key={`fil${deg}`} rotation={deg} origin="50, 50">
              <Path d="M3.4 22 V3.4 H22" fill="none" stroke={t.ornament} strokeWidth={1.1} strokeLinecap="square" />
              <Path d="M22 1.8 V5" fill="none" stroke={t.ornament} strokeWidth={1} strokeLinecap="square" />
              <Path d="M1.8 22 H5" fill="none" stroke={t.ornament} strokeWidth={1} strokeLinecap="square" />
            </G>
          ))}
        {fine &&
          CORNERS.map((deg) => (
            <G key={`orn${deg}`} rotation={deg} origin="50, 50">
              <CornerOrnament t={t} rank={t.rank} />
            </G>
          ))}

        {crest && (
          <G>
            {t.rank >= 4 && (
              <G>
                <Path d="M35 7 C29 2.5 23 2.8 18.5 6 C23.5 6 27 7.6 29.5 10.6 Z" fill={t.ornament} stroke={t.rim} strokeWidth={0.5} />
                <Path d="M65 7 C71 2.5 77 2.8 81.5 6 C76.5 6 73 7.6 70.5 10.6 Z" fill={t.ornament} stroke={t.rim} strokeWidth={0.5} />
              </G>
            )}
            <Rect x={35} y={0.6} width={30} height={12.4} fill={`url(#${ids.current.metal})`} stroke={t.rim} strokeWidth={0.9} />
            <Rect x={36.2} y={1.8} width={27.6} height={10} fill="none" stroke={t.light} strokeWidth={0.5} opacity={0.8} />
            {t.rank >= 3 && <Circle cx={38.6} cy={6.8} r={1.3} fill={t.gem} stroke={t.rim} strokeWidth={0.4} />}
            {t.rank >= 3 && <Circle cx={61.4} cy={6.8} r={1.3} fill={t.gem} stroke={t.rim} strokeWidth={0.4} />}
          </G>
        )}
      </Svg>

      {crest && (
        <View style={{ position: 'absolute', top: size * 0.068 - iconSize / 2, left: 0, right: 0, alignItems: 'center' }}>
          <Ionicons name={frame.icon} size={iconSize} color={t.rank >= 4 ? '#FFFFFF' : t.rim} />
        </View>
      )}
      {t.rank >= 4 && <Glow size={size} color={t.glow} animated={moving} />}
      {t.rank >= 5 && moving && <Glint size={size} />}
      {t.rank >= 5 && moving && fine && (
        <>
          <Twinkle left={size * 0.8} top={size * 0.02} size={size * 0.14} delay={300} duration={1300} />
          <Twinkle left={size * 0.04} top={size * 0.82} size={size * 0.12} delay={900} duration={1700} />
        </>
      )}
    </View>
  )
})
