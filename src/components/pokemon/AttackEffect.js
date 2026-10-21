import { useEffect, useRef } from 'react'
import { Animated, StyleSheet, View } from 'react-native'
import { motion } from '../../theme/tokens'
import { MOVES } from '../../data/pokemon'
import { useTheme } from '../../theme/ThemeContext'
import { DialogueBox } from './DialogueBox'

const BEAM_HEIGHT = [18, 26, 34]
const PARTICLES = 9

// beam: a solid stream from the mouth. particle: orb | ring | leaf | stone
const STYLE = {
  fire: { beam: true, particle: 'orb' },
  water: { beam: true, particle: 'ring' },
  electric: { beam: true, particle: 'orb' },
  grass: { beam: false, particle: 'leaf' },
  rock: { beam: false, particle: 'stone' },
  ghost: { beam: false, particle: 'orb' },
}

function particleLook(kind, i, outer, mid) {
  const size = kind === 'leaf' ? 18 : kind === 'stone' ? 12 + (i % 3) * 4 : 7 + (i % 3) * 3
  const base = { width: size, height: kind === 'leaf' ? size * 0.5 : size }
  if (kind === 'ring') return { ...base, borderRadius: size, borderWidth: 1.5, borderColor: outer }
  if (kind === 'leaf') return { ...base, backgroundColor: i % 2 ? mid : outer, borderTopLeftRadius: size, borderBottomRightRadius: size }
  if (kind === 'stone') return { ...base, backgroundColor: i % 2 ? mid : outer, borderRadius: size * 0.28 }
  return { ...base, borderRadius: size, backgroundColor: i % 2 ? mid : outer }
}

const t = (value, toValue, duration, easing = motion.ease.out, delay = 0) =>
  Animated.timing(value, { toValue, duration, easing, delay, useNativeDriver: true })

// Played when a focus session completes. Fired from `origin` (the Pokémon's mouth) towards
// `dir` (1 right, -1 left), reaching `reach` px. Flat shapes, each layer on its own clock:
// shock ring 0.7s, beam 0.9s, particles 0.85s staggered 60ms, dialogue 2s.
export function AttackEffect({ line, stage, origin, dir = 1, reach, onDone }) {
  const { habitatOf } = useTheme()
  const { type } = line
  const [outer, mid, core] = habitatOf(type).fx
  const ring = useRef(new Animated.Value(0)).current
  const beam = useRef(new Animated.Value(0)).current
  const beamOpacity = useRef(new Animated.Value(0)).current
  const flicker = useRef(new Animated.Value(1)).current
  const text = useRef(new Animated.Value(0)).current
  const particles = useRef([...Array(PARTICLES)].map(() => new Animated.Value(0))).current

  useEffect(() => {
    const flickerLoop = Animated.loop(
      Animated.sequence([t(flicker, 0.85, 80, motion.ease.inOut), t(flicker, 1.08, 80, motion.ease.inOut)]),
    )
    flickerLoop.start()
    Animated.parallel([
      t(ring, 1, 700),
      Animated.sequence([
        Animated.parallel([t(beam, 1, 420, motion.ease.out, 120), t(beamOpacity, 1, 100, motion.ease.out, 120)]),
        t(beamOpacity, 0, 360, motion.ease.in, 260),
      ]),
      Animated.stagger(60, particles.map((p) => t(p, 1, 850))),
      Animated.sequence([t(text, 1, 220), t(text, 0, 150, motion.ease.in, 1700)]),
    ]).start(() => {
      flickerLoop.stop()
      onDone()
    })
    return () => flickerLoop.stop()
  }, [ring, beam, beamOpacity, flicker, text, particles, onDone])

  const h = BEAM_HEIGHT[stage]
  const style = STYLE[type]
  const spins = style.particle === 'leaf' || style.particle === 'stone'

  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      {/* everything is drawn facing right from the origin, then mirrored when facing left */}
      <View style={{ position: 'absolute', left: origin.x, top: origin.y, width: 0, height: 0, transform: [{ scaleX: dir }] }}>
        <Animated.View
          style={{
            position: 'absolute',
            left: -90,
            top: -90,
            width: 180,
            height: 180,
            borderRadius: 90,
            borderWidth: 2,
            borderColor: outer,
            opacity: ring.interpolate({ inputRange: [0, 0.2, 1], outputRange: [0, 0.9, 0] }),
            transform: [{ scale: ring.interpolate({ inputRange: [0, 1], outputRange: [0.4, 1.5] }) }],
          }}
        />

        {style.beam && (
          <Animated.View
            style={{
              position: 'absolute',
              left: 0,
              top: -h / 2,
              width: reach,
              height: h,
              borderRadius: h,
              backgroundColor: outer,
              opacity: beamOpacity,
              transformOrigin: 'left center',
              transform: [{ scaleX: beam }, { scaleY: flicker }],
              justifyContent: 'center',
            }}
          >
            <View style={{ height: h * 0.56, borderRadius: h, backgroundColor: mid, justifyContent: 'center' }}>
              <View style={{ height: h * 0.24, borderRadius: h, backgroundColor: core }} />
            </View>
          </Animated.View>
        )}

        {particles.map((p, i) => {
          const look = particleLook(style.particle, i, outer, mid)
          return (
            <Animated.View
              key={i}
              style={{
                position: 'absolute',
                left: 0,
                top: -look.height / 2,
                ...look,
                opacity: p.interpolate({ inputRange: [0, 0.12, 1], outputRange: [0, 1, 0] }),
                transform: [
                  { translateX: p.interpolate({ inputRange: [0, 1], outputRange: [0, reach * (0.35 + (i / PARTICLES) * 0.65)] }) },
                  { translateY: p.interpolate({ inputRange: [0, 1], outputRange: [0, ((i % 5) - 2) * 14 - (type === 'fire' ? 12 : 0)] }) },
                  { rotate: p.interpolate({ inputRange: [0, 1], outputRange: ['0deg', spins ? '260deg' : '0deg'] }) },
                ],
              }}
            />
          )
        })}
      </View>

      <Animated.View
        style={{
          position: 'absolute',
          left: 16,
          right: 16,
          bottom: 16,
          opacity: text,
          transform: [{ translateY: text.interpolate({ inputRange: [0, 1], outputRange: [8, 0] }) }],
        }}
      >
        <DialogueBox>
          {line.names[stage]} used {MOVES[type][stage]}!
        </DialogueBox>
      </Animated.View>
    </View>
  )
}
