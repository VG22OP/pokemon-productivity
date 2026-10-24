import { useRef } from 'react'
import { Animated, View } from 'react-native'
import Svg, { Polygon } from 'react-native-svg'
import { motion } from '../../theme/tokens'
import { t, useValues, useOnce, jitter, Ring, Shape } from './attackParts'

// Effects that travel from the mouth to the target: beams and jets, fireballs, charged orbs, lobbed stones, rolling rings.

// ---- beam / stream ----
// A solid bar grows from the mouth and fades; sparks fly along it. `thick` in px.
export function Beam({ c, reach, fx, stage, particle = 'orb', thin }) {
  const thick = thin ?? fx.thick ?? [18, 26, 34][stage] ?? 26
  const [grow, show, spray] = useValues(3)
  const flick = useRef(new Animated.Value(1)).current
  const sparks = useValues(8)
  useOnce(() => {
    const loop = Animated.loop(Animated.sequence([t(flick, 0.85, 80, motion.ease.inOut), t(flick, 1.08, 80, motion.ease.inOut)]))
    if (fx.flicker || !thin) loop.start()
    const run = Animated.parallel([
      Animated.sequence([Animated.parallel([t(grow, 1, 420, motion.ease.out, 120), t(show, 1, 100, motion.ease.out, 120)]), t(show, 0, 360, motion.ease.in, 260)]),
      Animated.stagger(70, sparks.map((p) => t(p, 1, 800, motion.ease.out, 160))),
      t(spray, 1, 900),
    ])
    run.start()
    return () => {
      loop.stop()
      run.stop()
    }
  })
  return (
    <>
      <Ring c={c} />
      {fx.glow && <Animated.View style={{ position: 'absolute', left: 0, top: -thick, width: reach, height: thick * 2, borderRadius: thick, backgroundColor: c[0], opacity: show.interpolate({ inputRange: [0, 1], outputRange: [0, 0.22] }), transformOrigin: 'left center', transform: [{ scaleX: grow }] }} />}
      <Animated.View
        style={{ position: 'absolute', left: 0, top: -thick / 2, width: reach, height: thick, borderRadius: thick, backgroundColor: c[0], opacity: show, transformOrigin: 'left center', transform: [{ scaleX: grow }, { scaleY: flick }], justifyContent: 'center' }}
      >
        <View style={{ height: thick * 0.56, borderRadius: thick, backgroundColor: c[1], justifyContent: 'center' }}>
          <View style={{ height: thick * 0.24, borderRadius: thick, backgroundColor: c[2] }} />
        </View>
      </Animated.View>
      {sparks.map((p, i) => (
        <Animated.View
          key={i}
          style={{
            position: 'absolute',
            left: 0,
            top: -5,
            opacity: p.interpolate({ inputRange: [0, 0.12, 1], outputRange: [0, 1, 0] }),
            transform: [
              { translateX: p.interpolate({ inputRange: [0, 1], outputRange: [0, reach * (0.35 + (i / sparks.length) * 0.65)] }) },
              { translateY: p.interpolate({ inputRange: [0, 1], outputRange: [0, jitter(i, 22)] }) },
            ],
          }}
        >
          <Shape kind={particle} size={7 + (i % 3) * 3} c={c} i={i} />
        </Animated.View>
      ))}
    </>
  )
}

// ---- orbs: fireballs in a line (Ember) ----
export function Orbs({ c, reach }) {
  const balls = useValues(5)
  useOnce(() => {
    const a = Animated.stagger(140, balls.map((b) => t(b, 1, 720, motion.ease.out)))
    a.start()
    return () => a.stop()
  })
  return (
    <>
      <Ring c={c} size={90} />
      {balls.map((b, i) => (
        <Animated.View
          key={i}
          style={{
            position: 'absolute',
            left: -10,
            top: -10,
            opacity: b.interpolate({ inputRange: [0, 0.1, 0.85, 1], outputRange: [0, 1, 1, 0] }),
            transform: [
              { translateX: b.interpolate({ inputRange: [0, 1], outputRange: [0, reach * 0.92] }) },
              { translateY: b.interpolate({ inputRange: [0, 0.5, 1], outputRange: [0, -12 + jitter(i, 8), 4 + jitter(i + 3, 8)] }) },
              { scale: b.interpolate({ inputRange: [0, 0.2, 1], outputRange: [0.4, 1, 0.8] }) },
            ],
          }}
        >
          <Shape kind="orb" size={20 + (i % 2) * 4} c={c} />
        </Animated.View>
      ))}
    </>
  )
}

// ---- ball: charge at the mouth, fly, burst (Shadow Ball, Fire Blast, Aura Sphere) ----
export function Ball({ c, reach, fx }) {
  const [p, boom] = useValues(2)
  const size = fx.big ? 52 : 38
  const bits = useValues(6)
  useOnce(() => {
    const a = Animated.parallel([
      t(p, 1, 1100, motion.ease.inOut),
      t(boom, 1, 600, motion.ease.out, 950),
      Animated.stagger(30, bits.map((b) => t(b, 1, 600, motion.ease.out, 950))),
    ])
    a.start()
    return () => a.stop()
  })
  const x = p.interpolate({ inputRange: [0, 0.32, 1], outputRange: [0, 0, reach * 0.95] })
  return (
    <>
      <Animated.View
        style={{
          position: 'absolute',
          left: -size / 2,
          top: -size / 2,
          opacity: p.interpolate({ inputRange: [0, 0.05, 0.9, 1], outputRange: [0, 1, 1, 0] }),
          transform: [{ translateX: x }, { scale: p.interpolate({ inputRange: [0, 0.3, 1], outputRange: [0.1, 1, 0.9] }) }],
        }}
      >
        <Shape kind="orb" size={size} c={c} />
      </Animated.View>
      <View style={{ position: 'absolute', left: reach * 0.95, top: 0 }}>
        <Ring c={c} size={fx.big ? 150 : 110} delay={950} />
        {bits.map((b, i) => (
          <Animated.View
            key={i}
            style={{
              position: 'absolute',
              left: -5,
              top: -5,
              opacity: b.interpolate({ inputRange: [0, 0.15, 1], outputRange: [0, 1, 0] }),
              transform: [
                { translateX: b.interpolate({ inputRange: [0, 1], outputRange: [0, Math.cos((i / 6) * Math.PI * 2) * 54] }) },
                { translateY: b.interpolate({ inputRange: [0, 1], outputRange: [0, Math.sin((i / 6) * Math.PI * 2) * 54] }) },
              ],
            }}
          >
            <Shape kind="orb" size={9} c={c} />
          </Animated.View>
        ))}
      </View>
      <Animated.View
        pointerEvents="none"
        style={{ position: 'absolute', left: -size, top: -size, width: size * 2, height: size * 2, borderRadius: size, borderWidth: 2, borderColor: c[0], opacity: p.interpolate({ inputRange: [0, 0.15, 0.32], outputRange: [0, 0.7, 0] }), transform: [{ scale: p.interpolate({ inputRange: [0, 0.32], outputRange: [1.4, 0.4], extrapolate: 'clamp' }) }] }}
      />
    </>
  )
}

// ---- arc: lobbed stones (Rock Throw) ----
const ROCK = '4,14 7,6 15,4 21,10 19,19 9,21'
export function Arc({ c, reach, groundDy }) {
  const rocks = useValues(5)
  useOnce(() => {
    const a = Animated.stagger(110, rocks.map((r) => t(r, 1, 820, motion.ease.inOut)))
    a.start()
    return () => a.stop()
  })
  return (
    <>
      <Ring c={c} size={90} />
      {rocks.map((r, i) => {
        const size = 18 + (i % 3) * 5
        return (
          <Animated.View
            key={i}
            style={{
              position: 'absolute',
              left: -size / 2,
              top: -size / 2,
              opacity: r.interpolate({ inputRange: [0, 0.08, 0.9, 1], outputRange: [0, 1, 1, 0] }),
              transform: [
                { translateX: r.interpolate({ inputRange: [0, 1], outputRange: [0, reach * (0.62 + (i % 3) * 0.12)] }) },
                { translateY: r.interpolate({ inputRange: [0, 0.5, 1], outputRange: [0, -(60 + (i % 2) * 22), Math.max(10, groundDy - 6)] }) },
                { rotate: r.interpolate({ inputRange: [0, 1], outputRange: ['0deg', `${(i % 2 ? -1 : 1) * 300}deg`] }) },
              ],
            }}
          >
            <Svg width={size} height={size} viewBox="0 0 24 24">
              <Polygon points={ROCK} fill={c[1]} stroke={c[0]} strokeWidth={1.6} strokeLinejoin="round" />
            </Svg>
          </Animated.View>
        )
      })}
    </>
  )
}

// ---- pulse: rings roll outward (Confusion, Psychic, Dragon Pulse, Dark Pulse) ----
export function Pulse({ c, reach, fx }) {
  const rings = useValues(4)
  const d = fx.big ? 120 : 84
  useOnce(() => {
    const a = Animated.stagger(170, rings.map((r) => t(r, 1, 950, motion.ease.out)))
    a.start()
    return () => a.stop()
  })
  return (
    <>
      <Ring c={c} size={d} filled />
      {rings.map((r, i) => (
        <Animated.View
          key={i}
          style={{
            position: 'absolute',
            left: -d / 2,
            top: -d / 2,
            width: d,
            height: d,
            borderRadius: d / 2,
            borderWidth: 3 - (i > 1 ? 1 : 0),
            borderColor: c[i % 2 ? 1 : 0],
            opacity: r.interpolate({ inputRange: [0, 0.1, 1], outputRange: [0, 0.95, 0] }),
            transform: [
              { translateX: r.interpolate({ inputRange: [0, 1], outputRange: [0, reach * 0.8] }) },
              { scale: r.interpolate({ inputRange: [0, 1], outputRange: [0.25, fx.big ? 1.6 : 1.25] }) },
            ],
          }}
        />
      ))}
    </>
  )
}
