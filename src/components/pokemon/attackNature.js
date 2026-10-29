import { useMemo, useState } from 'react'
import { Animated, View } from 'react-native'
import Svg, { Circle, G, Path, Polygon, Polyline } from 'react-native-svg'
import { motion } from '../../theme/tokens'
import { t, useValues, useOnce, jitter, Ring, Shape } from './attackParts'

// Effects made of living things and weather: vines, leaves, bubbles, wind.

// ---- vines (Vine Whip) ----
// A tapered, leafy vine drawn frame by frame. Each point along it follows the base swing a little
// late, so the tip lags and then snaps through like a real whip crack; a ripple runs down it.
// Timeline (0..1): wind up, lash down to the ground (impact), recoil, pull back in.
const WHIP_MS = 1000
const WHIP_FRAMES = 36
const SEGMENTS = 16

const key = (t, keys) => {
  for (let i = 1; i < keys.length; i++) {
    if (t <= keys[i][0]) {
      const [t0, v0] = keys[i - 1]
      const [t1, v1] = keys[i]
      const k = (t - t0) / (t1 - t0)
      const e = k * k * (3 - 2 * k) // smoothstep
      return v0 + (v1 - v0) * e
    }
  }
  return keys.at(-1)[1]
}

function whipFrame(t0, len, endDeg, delay = 0, spread = 0) {
  const t = Math.max(0, Math.min(1, (t0 - delay) / (1 - delay)))
  const swing = [[0, -15 + spread], [0.25, -80 + spread], [0.5, endDeg + spread], [0.68, endDeg - 22 + spread], [1, endDeg - 8 + spread]]
  const reachK = [[0, 0.35], [0.25, 0.62], [0.5, 1], [0.78, 0.95], [1, 0]]
  const L = key(t, reachK)
  const seg = (len * L) / SEGMENTS
  const ripple = Math.sin(t * Math.PI) * 9 * (spread ? -1 : 1)
  let x = 0
  let y = 0
  const spine = [{ x, y, s: 0 }]
  for (let i = 0; i < SEGMENTS; i++) {
    const s = i / SEGMENTS
    const deg = key(Math.max(0, t - 0.16 * s), swing) + Math.sin(s * Math.PI * 2.4 - t * 16) * ripple * s
    x += seg * Math.cos((deg * Math.PI) / 180)
    y += seg * Math.sin((deg * Math.PI) / 180)
    spine.push({ x, y, s: (i + 1) / SEGMENTS })
  }
  // outline of a tapering ribbon around the spine
  const left = []
  const right = []
  spine.forEach((p, i) => {
    const q = spine[Math.min(i + 1, spine.length - 1)]
    const r = spine[Math.max(i - 1, 0)]
    const dx = q.x - r.x
    const dy = q.y - r.y
    const d = Math.hypot(dx, dy) || 1
    const w = 3.6 * (1 - p.s) + 1 // a slim, whip-like taper
    left.push(`${p.x - (dy / d) * w},${p.y + (dx / d) * w}`)
    right.push(`${p.x + (dy / d) * w},${p.y - (dx / d) * w}`)
  })
  return { outline: [...left, ...right.reverse()].join(' '), spine, strike: t > 0.42 && t < 0.62 }
}

export function Whip({ c, reach, groundDy }) {
  const len = reach * 0.9
  const endDeg = Math.min(46, Math.max(14, (Math.atan2(groundDy, len) * 180) / Math.PI))
  // two vines, like Bulbasaur's: the second a beat behind, a little shorter, swinging a little wider
  const frames = useMemo(
    () => [0, 1].map((v) => Array.from({ length: WHIP_FRAMES }, (_, i) => whipFrame(i / (WHIP_FRAMES - 1), len * (v ? 0.9 : 1), endDeg, v ? 0.1 : 0, v ? 16 : 0))),
    [len, endDeg],
  )
  const [i, setI] = useState(0)
  const hit = useValues(1)[0]
  useOnce(() => {
    const step = setInterval(() => setI((n) => Math.min(WHIP_FRAMES - 1, n + 1)), WHIP_MS / WHIP_FRAMES)
    const run = t(hit, 1, 600, motion.ease.out, 480)
    run.start()
    return () => {
      clearInterval(step)
      run.stop()
    }
  })
  const pad = 30
  const top = -len - pad
  const height = len + groundDy + pad * 2 + 40
  // ghost: an earlier frame drawn faint behind the vine, so each lash leaves a short motion streak
  const vine = (f, id, ghost) => {
    const tip = f.spine.at(-1)
    const at = (p) => `${p.x + pad},${p.y - top}`
    const outline = f.outline.split(' ').map((p) => {
      const [x, y] = p.split(',')
      return `${+x + pad},${+y - top}`
    }).join(' ')
    if (ghost) return <Polygon key={`g${id}-${ghost}`} points={outline} fill={c[1]} opacity={ghost === 1 ? 0.28 : 0.14} />
    // small leaves sprout along the vine
    const leafAt = (idx, flip) => {
      const p = f.spine[idx]
      const q = f.spine[Math.min(idx + 1, f.spine.length - 1)]
      const ang = (Math.atan2(q.y - p.y, q.x - p.x) * 180) / Math.PI + (flip ? -50 : 50)
      return <Path key={`l${id}-${idx}`} d="M0 0C3 -6 9 -6 12 0C9 4 3 4 0 0Z" fill={c[1]} stroke={c[0]} strokeWidth={0.8} transform={`translate(${p.x + pad},${p.y - top}) rotate(${ang})`} />
    }
    const tipAng = (Math.atan2(tip.y - f.spine.at(-2).y, tip.x - f.spine.at(-2).x) * 180) / Math.PI
    return (
      <G key={`v${id}`}>
        <Polygon points={outline} fill={c[0]} />
        <Polyline points={f.spine.map(at).join(' ')} fill="none" stroke={c[2]} strokeWidth={0.9} strokeLinecap="round" opacity={0.8} />
        {[5, 10].map((n, k) => leafAt(n, (k + id) % 2 === 0))}
        <Path d="M0 0C4 -8 12 -8 17 0C12 6 4 6 0 0Z" fill={c[1]} stroke={c[0]} strokeWidth={1} transform={`translate(${tip.x + pad},${tip.y - top}) rotate(${tipAng})`} />
        <Circle cx={tip.x + pad} cy={tip.y - top} r={1.6} fill={c[2]} />
      </G>
    )
  }
  const trail = (v) => [2, 1].filter((k) => i - k >= 0).map((k) => vine(frames[v][i - k], v, k))
  return (
    <>
      <Ring c={c} size={90} />
      <View pointerEvents="none" style={{ position: 'absolute', left: -pad, top, width: len + pad * 2, height }}>
        <Svg width={len + pad * 2} height={height}>
          {trail(1)}
          {vine(frames[1][i], 1)}
          {trail(0)}
          {vine(frames[0][i], 0)}
        </Svg>
      </View>      <View style={{ position: 'absolute', left: len * Math.cos((endDeg * Math.PI) / 180), top: len * Math.sin((endDeg * Math.PI) / 180) }}>
        <Ring c={c} size={80} delay={480} ms={560} />
        {[0, 1, 2, 3, 4].map((n) => (
          <Animated.View
            key={n}
            style={{
              position: 'absolute',
              left: -7,
              top: -4,
              opacity: hit.interpolate({ inputRange: [0, 0.15, 1], outputRange: [0, 1, 0] }),
              transform: [
                { translateX: hit.interpolate({ inputRange: [0, 1], outputRange: [0, Math.cos((n / 5) * Math.PI * 2 + 0.6) * 42] }) },
                { translateY: hit.interpolate({ inputRange: [0, 1], outputRange: [0, Math.sin((n / 5) * Math.PI * 2 + 0.6) * 32 - 12] }) },
                { rotate: hit.interpolate({ inputRange: [0, 1], outputRange: ['0deg', `${(n % 2 ? -1 : 1) * 220}deg`] }) },
              ],
            }}
          >
            <Shape kind="leaf" size={12} c={c} i={n} />
          </Animated.View>
        ))}
      </View>
    </>
  )
}
// ---- leaves: a volley of spinning leaves on wavy paths (Razor Leaf) ----
export function Leaves({ c, reach }) {
  const leaves = useValues(10)
  useOnce(() => {
    const a = Animated.stagger(70, leaves.map((l) => t(l, 1, 950, motion.ease.out)))
    a.start()
    return () => a.stop()
  })
  return (
    <>
      <Ring c={c} size={100} />
      {leaves.map((l, i) => {
        const lane = ((i % 5) - 2) * 15
        const wave = 10 + (i % 3) * 5
        return (
          <Animated.View
            key={i}
            style={{
              position: 'absolute',
              left: 0,
              top: -7,
              opacity: l.interpolate({ inputRange: [0, 0.1, 0.85, 1], outputRange: [0, 1, 1, 0] }),
              transform: [
                { translateX: l.interpolate({ inputRange: [0, 1], outputRange: [0, reach * (0.55 + (i / leaves.length) * 0.45)] }) },
                { translateY: l.interpolate({ inputRange: [0, 0.25, 0.5, 0.75, 1], outputRange: [0, lane - wave, lane, lane + wave, lane] }) },
                { rotate: l.interpolate({ inputRange: [0, 1], outputRange: ['0deg', `${(i % 2 ? -1 : 1) * 420}deg`] }) },
              ],
            }}
          >
            <Shape kind="leaf" size={20} c={c} i={i} />
          </Animated.View>
        )
      })}
    </>
  )
}

// ---- bubbles drifting and popping (Bubble Beam) ----
export function Bubbles({ c, reach }) {
  const bubbles = useValues(9)
  useOnce(() => {
    const a = Animated.stagger(90, bubbles.map((b) => t(b, 1, 1100, motion.ease.out)))
    a.start()
    return () => a.stop()
  })
  return (
    <>
      <Ring c={c} size={90} />
      {bubbles.map((b, i) => {
        const size = 12 + (i % 4) * 5
        const dir = i % 2 ? 1 : -1
        return (
          <Animated.View
            key={i}
            style={{
              position: 'absolute',
              left: 0,
              top: -size / 2,
              opacity: b.interpolate({ inputRange: [0, 0.1, 0.8, 1], outputRange: [0, 1, 1, 0] }),
              transform: [
                { translateX: b.interpolate({ inputRange: [0, 1], outputRange: [0, reach * (0.45 + (i / bubbles.length) * 0.5)] }) },
                { translateY: b.interpolate({ inputRange: [0, 0.25, 0.5, 0.75, 1], outputRange: [0, -14 * dir, 0, 14 * dir, jitter(i, 10)] }) },
                { scale: b.interpolate({ inputRange: [0, 0.2, 0.8, 1], outputRange: [0.4, 1, 1, 1.5] }) },
              ],
            }}
          >
            <Shape kind="ring" size={size} c={c} />
          </Animated.View>
        )
      })}
    </>
  )
}

// ---- wind: curved gusts sweeping out (Gust, Hurricane) ----
export function Swirl({ c, reach, fx }) {
  const n = fx.big ? 6 : 4
  const gusts = useValues(n)
  useOnce(() => {
    const a = Animated.stagger(110, gusts.map((g) => t(g, 1, 900, motion.ease.out)))
    a.start()
    return () => a.stop()
  })
  const w = fx.big ? 110 : 80
  return (
    <>
      <Ring c={c} size={fx.big ? 130 : 90} />
      {gusts.map((g, i) => (
        <Animated.View
          key={i}
          style={{
            position: 'absolute',
            left: 0,
            top: -w / 4 + (i % 3 - 1) * 20,
            opacity: g.interpolate({ inputRange: [0, 0.12, 0.8, 1], outputRange: [0, 0.95, 0.8, 0] }),
            transform: [
              { translateX: g.interpolate({ inputRange: [0, 1], outputRange: [0, reach * 0.85] }) },
              { scaleX: g.interpolate({ inputRange: [0, 0.3, 1], outputRange: [0.4, 1, 1.3] }) },
              { rotate: g.interpolate({ inputRange: [0, 1], outputRange: [`${-12 + i * 6}deg`, `${14 - i * 5}deg`] }) },
            ],
          }}
        >
          <Svg width={w} height={w / 2} viewBox="0 0 80 40">
            <Path d="M2 24C16 4 36 2 52 14C62 21 70 20 78 12" fill="none" stroke={c[i % 2 ? 1 : 0]} strokeWidth={4.5} strokeLinecap="round" />
            <Path d="M10 30C24 16 40 14 54 24" fill="none" stroke={c[2]} strokeWidth={2} strokeLinecap="round" opacity={0.8} />
          </Svg>
        </Animated.View>
      ))}
    </>
  )
}
