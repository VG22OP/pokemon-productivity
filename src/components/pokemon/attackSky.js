import { useMemo } from 'react'
import { Animated, View } from 'react-native'
import Svg, { Path, Polygon, Polyline } from 'react-native-svg'
import { motion } from '../../theme/tokens'
import { t, useValues, useOnce, jitter, Ring } from './attackParts'

// Effects that strike around the target: stones erupting from the ground, bolts of lightning.

// ---- erupt: stones burst up from the ground in a line (Stone Edge) ----
export function Erupt({ c, reach, groundDy }) {
  const spikes = useValues(6)
  useOnce(() => {
    const a = Animated.stagger(90, spikes.map((s) => t(s, 1, 900, motion.ease.out)))
    a.start()
    return () => a.stop()
  })
  return (
    <>
      {spikes.map((s, i) => {
        const w = 26 + (i % 3) * 6
        const hgt = 46 + i * 7
        return (
          <Animated.View
            key={i}
            style={{
              position: 'absolute',
              left: reach * (0.16 + i * 0.145) - w / 2,
              top: groundDy - hgt,
              opacity: s.interpolate({ inputRange: [0, 0.08, 0.7, 1], outputRange: [0, 1, 1, 0] }),
              transformOrigin: 'bottom',
              transform: [{ scaleY: s.interpolate({ inputRange: [0, 0.22, 0.4, 1], outputRange: [0, 1.12, 1, 1] }) }],
            }}
          >
            <Svg width={w} height={hgt} viewBox="0 0 24 40" preserveAspectRatio="none">
              <Polygon points="0,40 7,12 12,0 18,14 24,40" fill={c[1]} stroke={c[0]} strokeWidth={1.8} strokeLinejoin="round" />
              <Path d="M12 2L11 38" stroke={c[2]} strokeWidth={1.2} opacity={0.6} />
            </Svg>
          </Animated.View>
        )
      })}
      {spikes.map((s, i) => (
        <View key={`d${i}`} style={{ position: 'absolute', left: reach * (0.16 + i * 0.145), top: groundDy }}>
          <Ring c={c} size={52} delay={i * 90} ms={520} />
        </View>
      ))}
    </>
  )
}

// ---- lightning: jagged bolts ----
const bolt = (length, segments, spread, seed) => {
  const pts = []
  for (let i = 0; i <= segments; i++) pts.push(`${(i / segments) * length},${i === 0 || i === segments ? 0 : jitter(i + seed * 7, spread)}`)
  return pts.join(' ')
}

// zap: bolts crackle from the mouth to the target and flicker (Thunder Shock, Thunderbolt)
export function Zap({ c, reach, fx }) {
  const v = useValues(1)[0]
  const bolts = useMemo(() => (fx.long ? [0, 1, 2] : [0, 1]).map((s) => bolt(reach, fx.long ? 14 : 9, fx.long ? 26 : 18, s)), [reach, fx.long])
  useOnce(() => {
    const a = t(v, 1, 900, motion.ease.out)
    a.start()
    return () => a.stop()
  })
  const flicker = v.interpolate({ inputRange: [0, 0.08, 0.18, 0.28, 0.4, 0.55, 0.7, 1], outputRange: [0, 1, 0.15, 1, 0.3, 1, 0.1, 0] })
  return (
    <>
      <Ring c={c} size={110} filled />
      <Animated.View style={{ position: 'absolute', left: 0, top: -50, opacity: flicker }}>
        <Svg width={reach} height={100} viewBox={`0 -50 ${reach} 100`}>
          {bolts.map((pts, i) => (
            <Polyline key={`o${i}`} points={pts} fill="none" stroke={c[0]} strokeWidth={fx.long ? 7 : 5} strokeLinejoin="round" strokeLinecap="round" opacity={0.9 - i * 0.2} />
          ))}
          {bolts.map((pts, i) => (
            <Polyline key={`i${i}`} points={pts} fill="none" stroke={c[2]} strokeWidth={fx.long ? 2.6 : 2} strokeLinejoin="round" strokeLinecap="round" />
          ))}
        </Svg>
      </Animated.View>
      <Animated.View style={{ position: 'absolute', left: reach - 20, top: -20, width: 40, height: 40, borderRadius: 20, backgroundColor: c[1], opacity: v.interpolate({ inputRange: [0, 0.15, 0.5, 1], outputRange: [0, 0.8, 0.2, 0] }), transform: [{ scale: v.interpolate({ inputRange: [0, 1], outputRange: [0.4, 1.8] }) }] }} />
    </>
  )
}

// strike: bolts fall from the sky around the target, with a flash (Thunder)
export function Strike({ c, reach, groundDy, originY }) {
  const strikes = useValues(4)
  const flash = useValues(1)[0]
  const dropH = originY + groundDy
  const xs = [0.4, 0.62, 0.84, 0.28].map((k) => reach * k)
  const shapes = useMemo(() => xs.map((_, i) => Array.from({ length: 9 }, (__, k) => `${k === 0 || k === 8 ? 20 : 20 + jitter(k + i * 5, 14)},${(k / 8) * dropH}`).join(' ')), [dropH]) // eslint-disable-line react-hooks/exhaustive-deps
  useOnce(() => {
    const a = Animated.parallel([Animated.stagger(120, strikes.map((s) => t(s, 1, 700, motion.ease.out, 80))), Animated.sequence([t(flash, 1, 70, motion.ease.out, 80), t(flash, 0, 320, motion.ease.in)])])
    a.start()
    return () => a.stop()
  })
  return (
    <>
      <View pointerEvents="none" style={{ position: 'absolute', left: -2000, top: -2000, width: 4000, height: 4000 }}>
        <Animated.View style={{ flex: 1, backgroundColor: c[2], opacity: flash.interpolate({ inputRange: [0, 1], outputRange: [0, 0.22] }) }} />
      </View>
      {strikes.map((s, i) => (
        <Animated.View
          key={i}
          style={{ position: 'absolute', left: xs[i] - 20, top: -originY, opacity: s.interpolate({ inputRange: [0, 0.06, 0.16, 0.3, 0.42, 1], outputRange: [0, 1, 0.2, 1, 0.1, 0] }) }}
        >
          <Svg width={40} height={dropH}>
            <Polyline points={shapes[i]} fill="none" stroke={c[0]} strokeWidth={6} strokeLinejoin="round" strokeLinecap="round" />
            <Polyline points={shapes[i]} fill="none" stroke={c[2]} strokeWidth={2.2} strokeLinejoin="round" strokeLinecap="round" />
          </Svg>
        </Animated.View>
      ))}
      {xs.map((x, i) => (
        <View key={`g${i}`} style={{ position: 'absolute', left: x, top: groundDy }}>
          <Ring c={c} size={64} delay={80 + i * 120} ms={520} />
        </View>
      ))}
    </>
  )
}
