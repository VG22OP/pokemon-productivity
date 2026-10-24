import { useEffect, useMemo, useRef } from 'react'
import { Animated, StyleSheet, View } from 'react-native'
import Svg, { Circle, Path, Polygon } from 'react-native-svg'
import { useTheme } from '../../theme/ThemeContext'
import { motion } from '../../theme/tokens'
import { useReducedMotion } from '../../hooks/useReducedMotion'

// The tap effect: drawn shapes per type, every piece on its own path, delay and clock.
//   electric: lightning bolts strike around it, a flash behind   fire: two-tone flames rise
//   water: droplets spray up, a splash ring at the feet          grass: veined leaves spin out
//   rock: rocks burst from the feet with a dust ring             ghost: little wisps drift up

// 24×24 shapes, coloured from the type's fx palette [outer, mid, core]
const SHAPES = {
  bolt: ([o, , c]) => <Path d="M13 1L4 14H11L9 23L20 9H13L15 1Z" fill={c} stroke={o} strokeWidth={1.6} strokeLinejoin="round" />,
  flame: ([o, m, c]) => (
    <>
      <Path d="M12 1C13.5 6 19 8.5 19 14.5A7 7 0 0 1 5 14.5C5 11 7.5 9 8.5 6.5C9.5 9 11 9.5 11 9.5C11 6 12 3.5 12 1Z" fill={o} />
      <Path d="M12 9C13 12 15.5 13 15.5 16A3.5 3.5 0 0 1 8.5 16C8.5 13.5 11 12.5 12 9Z" fill={m} />
      <Circle cx={12} cy={17} r={1.6} fill={c} />
    </>
  ),
  drop: ([o, m]) => (
    <>
      <Path d="M12 2C12 2 5 10.5 5 15A7 7 0 0 0 19 15C19 10.5 12 2 12 2Z" fill={m} stroke={o} strokeWidth={1} />
      <Circle cx={9.5} cy={14} r={1.8} fill="#FFFFFF" opacity={0.7} />
    </>
  ),
  leaf: ([o, , c]) => (
    <>
      <Path d="M3 21C3 12 9 4 21 3C20 15 12 21 3 21Z" fill={o} />
      <Path d="M5 19L18 6" stroke={c} strokeWidth={1.4} strokeLinecap="round" />
    </>
  ),
  rock: ([o, m]) => <Polygon points="4,14 7,6 15,4 21,10 19,19 9,21" fill={m} stroke={o} strokeWidth={1.4} strokeLinejoin="round" />,
  feather: ([o, , c]) => (
    <>
      <Path d="M20 3C10 4 4 12 4 21C9 20 15 16 17 11C18.5 8 19.5 5.5 20 3Z" fill={o} />
      <Path d="M4 21L17 6" stroke={c} strokeWidth={1.3} strokeLinecap="round" />
    </>
  ),
  scale: ([o, m, c]) => (
    <>
      <Polygon points="12,2 21,12 12,22 3,12" fill={o} />
      <Polygon points="12,6 17,12 12,18 7,12" fill={m} />
      <Circle cx={12} cy={12} r={1.6} fill={c} />
    </>
  ),
  star: ([o, m, c]) => (
    <>
      <Polygon points="12,1 14.5,9.5 23,12 14.5,14.5 12,23 9.5,14.5 1,12 9.5,9.5" fill={o} />
      <Circle cx={12} cy={12} r={2.4} fill={c} />
      <Circle cx={12} cy={12} r={1} fill={m} />
    </>
  ),
  impact: ([o, m, c]) => (
    <>
      <Polygon points="12,1 15,8 23,6 17,12 23,18 15,16 12,23 9,16 1,18 7,12 1,6 9,8" fill={o} />
      <Circle cx={12} cy={12} r={3.2} fill={m} />
      <Circle cx={12} cy={12} r={1.4} fill={c} />
    </>
  ),
  shade: ([o, m]) => (
    <>
      <Circle cx={12} cy={12} r={9} fill={m} opacity={0.85} />
      <Circle cx={12} cy={12} r={5.5} fill={o} />
      <Circle cx={10} cy={10} r={1.6} fill="#FFFFFF" opacity={0.5} />
    </>
  ),
  wisp: ([o, m]) => (
    <>
      <Path d="M12 3C7.5 3 5 6.5 5 11V20L7.5 18L10 20L12 18L14 20L16.5 18L19 20V11C19 6.5 16.5 3 12 3Z" fill={m} opacity={0.8} />
      <Circle cx={9.5} cy={10.5} r={1.5} fill="#FFFFFF" />
      <Circle cx={14.5} cy={10.5} r={1.5} fill="#FFFFFF" />
      <Circle cx={9.5} cy={10.5} r={0.7} fill={o} />
      <Circle cx={14.5} cy={10.5} r={0.7} fill={o} />
    </>
  ),
}

// x0/y0: start as a fraction of the sprite (0..1); dx/dy: travel in px; ms: duration; size in px.
const RECIPES = {
  electric: { n: 6, shape: 'bolt', x0: [-0.15, 1.15], y0: [-0.25, 0.55], dx: [-6, 6], dy: [6, 18], ms: [320, 480], size: [20, 30], flicker: true, flash: true },
  fire: { n: 8, shape: 'flame', x0: [0.2, 0.8], y0: [0.35, 0.7], dx: [-22, 22], dy: [-95, -55], ms: [600, 900], size: [14, 22] },
  water: { n: 7, shape: 'drop', x0: [0.3, 0.7], y0: [0.4, 0.6], dx: [-55, 55], dy: [-85, -45], ms: [650, 900], size: [12, 18], ring: 'splash' },
  grass: { n: 7, shape: 'leaf', x0: [0.3, 0.7], y0: [0.3, 0.6], dx: [-75, 75], dy: [-30, 45], ms: [750, 1000], size: [14, 20], spin: true },
  rock: { n: 6, shape: 'rock', x0: [0.3, 0.7], y0: [0.92, 1], dx: [-70, 70], dy: [-45, -15], ms: [500, 700], size: [12, 20], spin: true, ring: 'dust' },
  ghost: { n: 4, shape: 'wisp', x0: [0.25, 0.75], y0: [0.25, 0.55], dx: [-30, 30], dy: [-100, -65], ms: [1000, 1300], size: [20, 28] },
  flying: { n: 7, shape: 'feather', x0: [0.2, 0.8], y0: [0.2, 0.6], dx: [-80, 80], dy: [-70, 20], ms: [800, 1100], size: [14, 22], spin: true },
  dragon: { n: 6, shape: 'scale', x0: [0.2, 0.8], y0: [0.4, 0.8], dx: [-60, 60], dy: [-80, -30], ms: [650, 900], size: [12, 20], spin: true, ring: 'dust' },
  psychic: { n: 6, shape: 'star', x0: [0.2, 0.8], y0: [0.15, 0.55], dx: [-45, 45], dy: [-90, -50], ms: [900, 1200], size: [14, 24], flash: true },
  fighting: { n: 5, shape: 'impact', x0: [0.3, 0.7], y0: [0.3, 0.6], dx: [-70, 70], dy: [-30, 25], ms: [380, 560], size: [16, 26] },
  dark: { n: 5, shape: 'shade', x0: [0.2, 0.8], y0: [0.35, 0.75], dx: [-50, 50], dy: [-70, -25], ms: [800, 1100], size: [14, 22], ring: 'splash' },
}

const rand = (a, b) => a + Math.random() * (b - a)

// A soft disc behind the body (electric) or an expanding ring at the feet (water splash, rock dust).
function Wave({ kind, color, width, height }) {
  const v = useRef(new Animated.Value(0)).current
  useEffect(() => {
    Animated.timing(v, { toValue: 1, duration: kind === 'flash' ? 380 : 620, easing: motion.ease.out, useNativeDriver: true }).start()
  }, [v, kind])
  const d = Math.max(width, height) * (kind === 'flash' ? 1.1 : 0.9)
  const atFeet = kind !== 'flash'
  return (
    <Animated.View
      pointerEvents="none"
      style={{
        position: 'absolute',
        left: width / 2 - d / 2,
        top: atFeet ? height - d * 0.14 : height * 0.45 - d / 2,
        width: d,
        height: atFeet ? d * 0.28 : d,
        borderRadius: d,
        backgroundColor: kind === 'flash' ? color : 'transparent',
        borderWidth: atFeet ? 2.5 : 0,
        borderColor: color,
        opacity: v.interpolate({ inputRange: [0, 0.2, 1], outputRange: [0, kind === 'flash' ? 0.45 : 0.8, 0] }),
        transform: [{ scale: v.interpolate({ inputRange: [0, 1], outputRange: [0.5, kind === 'flash' ? 1.4 : 1.6] }) }],
      }}
    />
  )
}

export function TapBurst({ type, playKey, width, height }) {
  const { habitatOf } = useTheme()
  const reduced = useReducedMotion()
  const recipe = RECIPES[type] ?? RECIPES.fire
  const fx = habitatOf(type).fx
  const parts = useMemo(
    () =>
      Array.from({ length: recipe.n }, () => ({
        x: rand(...recipe.x0) * width,
        y: rand(...recipe.y0) * height,
        dx: rand(...recipe.dx),
        dy: rand(...recipe.dy),
        ms: rand(...recipe.ms),
        delay: rand(0, recipe.flicker ? 220 : 140),
        size: rand(...recipe.size),
        rot: rand(-40, 40),
        spin: rand(-360, 360),
      })),
    // a new playKey scatters a fresh burst
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [playKey, type, width, height],
  )
  const values = useRef([]).current
  parts.forEach((_, i) => (values[i] ??= new Animated.Value(0)))

  useEffect(() => {
    if (reduced) return
    const anims = parts.map((p, i) => {
      values[i].setValue(0)
      return Animated.timing(values[i], { toValue: 1, duration: p.ms, delay: p.delay, easing: motion.ease.out, useNativeDriver: true })
    })
    Animated.parallel(anims).start()
    return () => anims.forEach((a) => a.stop())
  }, [parts, reduced, values])

  if (reduced) return null
  const Shape = SHAPES[recipe.shape]
  // bolts strike: flash on and off; everything else fades in, holds, fades out
  const opacity = recipe.flicker ? [0, 1, 0.15, 1, 0.3, 0] : [0, 1, 1, 0]

  return (
    <View pointerEvents="none" style={[StyleSheet.absoluteFill, { overflow: 'visible' }]}>
      {recipe.flash && <Wave key={`f-${playKey}`} kind="flash" color={fx[1]} width={width} height={height} />}
      {recipe.ring && <Wave key={`r-${playKey}`} kind={recipe.ring} color={fx[recipe.ring === 'dust' ? 2 : 1]} width={width} height={height} />}
      {parts.map((p, i) => {
        const v = values[i]
        return (
          <Animated.View
            key={`${playKey}-${i}`}
            style={{
              position: 'absolute',
              left: p.x - p.size / 2,
              top: p.y - p.size / 2,
              width: p.size,
              height: p.size,
              opacity: v.interpolate({ inputRange: opacity.map((_, k) => k / (opacity.length - 1)), outputRange: opacity }),
              transform: [
                { translateX: v.interpolate({ inputRange: [0, 1], outputRange: [0, p.dx] }) },
                { translateY: v.interpolate({ inputRange: [0, 1], outputRange: [0, p.dy] }) },
                { rotate: v.interpolate({ inputRange: [0, 1], outputRange: [`${p.rot}deg`, `${p.rot + (recipe.spin ? p.spin : 0)}deg`] }) },
                { scale: v.interpolate({ inputRange: [0, 0.25, 1], outputRange: recipe.flicker ? [0.4, 1.15, 0.9] : [0.4, 1, 0.55] }) },
              ],
            }}
          >
            <Svg width={p.size} height={p.size} viewBox="0 0 24 24">
              {Shape(fx)}
            </Svg>
          </Animated.View>
        )
      })}
    </View>
  )
}

// The body's own reaction, layered on top of the hop. Driven by `v` (0→1).
export function tapReaction(type, v) {
  switch (type) {
    case 'electric': // fast jitter
      return { transform: [{ translateX: v.interpolate({ inputRange: [0, 0.12, 0.24, 0.36, 0.48, 0.6, 0.8, 1], outputRange: [0, -5, 5, -4, 4, -2, 1, 0] }) }] }
    case 'rock': // heavy stomp: squash then recover
      return { transform: [{ scaleY: v.interpolate({ inputRange: [0, 0.25, 0.6, 1], outputRange: [1, 0.86, 1.04, 1] }) }, { scaleX: v.interpolate({ inputRange: [0, 0.25, 0.6, 1], outputRange: [1, 1.1, 0.98, 1] }) }] }
    case 'grass': // sway
      return { transform: [{ rotate: v.interpolate({ inputRange: [0, 0.3, 0.65, 1], outputRange: ['0deg', '-7deg', '5deg', '0deg'] }) }] }
    case 'ghost': // go see-through, then back
      return { opacity: v.interpolate({ inputRange: [0, 0.35, 0.7, 1], outputRange: [1, 0.25, 0.6, 1] }) }
    case 'flying': // a wing-flap: squash wide, snap back
      return { transform: [{ scaleX: v.interpolate({ inputRange: [0, 0.2, 0.45, 0.7, 1], outputRange: [1, 1.12, 0.94, 1.06, 1] }) }, { rotate: v.interpolate({ inputRange: [0, 0.3, 0.6, 1], outputRange: ['0deg', '-5deg', '4deg', '0deg'] }) }] }
    case 'dragon': // a roar: swell up, hold, settle
      return { transform: [{ scale: v.interpolate({ inputRange: [0, 0.25, 0.7, 1], outputRange: [1, 1.12, 1.08, 1] }) }] }
    case 'psychic': // hover: rise a little, drift, settle
      return { transform: [{ translateY: v.interpolate({ inputRange: [0, 0.3, 0.7, 1], outputRange: [0, -16, -12, 0] }) }] }
    case 'fighting': // a quick jab to the side
      return { transform: [{ translateX: v.interpolate({ inputRange: [0, 0.15, 0.3, 0.5, 1], outputRange: [0, 9, -3, 4, 0] }) }, { scaleX: v.interpolate({ inputRange: [0, 0.15, 0.4, 1], outputRange: [1, 1.1, 0.97, 1] }) }] }
    case 'dark': // dim, then back
      return { opacity: v.interpolate({ inputRange: [0, 0.3, 0.75, 1], outputRange: [1, 0.45, 0.7, 1] }) }
    default:
      return null
  }
}

// Whether the Pokémon also hops (stompers, ghosts, roarers, floaters and shadows don't).
export const tapHops = (type) => !['rock', 'ghost', 'dragon', 'psychic', 'dark'].includes(type)
