import { useEffect, useRef } from 'react'
import { Animated, StyleSheet, View } from 'react-native'
import { motion } from '../../theme/tokens'
import { MOVES } from '../../data/pokemon'
import { useTheme } from '../../theme/ThemeContext'
import { DialogueBox } from './DialogueBox'

const BEAM_HEIGHT = [18, 26, 34]
const PARTICLES = 9

const t = (value, toValue, duration, easing = motion.ease.out, delay = 0) =>
  Animated.timing(value, { toValue, duration, easing, delay, useNativeDriver: true })

// Played when a focus session completes. Flat shapes only, each layer on its own clock:
// shock ring 0.7s, beam 0.9s, particles 0.85s staggered 60ms, dialogue 2s.
export function AttackEffect({ line, stage, onDone }) {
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
  const grass = type === 'grass'

  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      <View style={[StyleSheet.absoluteFill, { alignItems: 'center', justifyContent: 'center' }]}>
        <Animated.View
          style={{
            width: 200,
            height: 200,
            borderRadius: 100,
            borderWidth: 2,
            borderColor: outer,
            opacity: ring.interpolate({ inputRange: [0, 0.2, 1], outputRange: [0, 0.9, 0] }),
            transform: [{ scale: ring.interpolate({ inputRange: [0, 1], outputRange: [0.5, 1.5] }) }],
          }}
        />
      </View>

      {!grass && (
        <Animated.View
          style={{
            position: 'absolute',
            left: '56%',
            top: '46%',
            marginTop: -h / 2,
            width: '46%',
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
        const size = grass ? 18 : 7 + (i % 3) * 3
        return (
          <Animated.View
            key={i}
            style={{
              position: 'absolute',
              left: '56%',
              top: '46%',
              width: size,
              height: grass ? size * 0.5 : size,
              backgroundColor: type === 'water' ? 'transparent' : i % 2 ? mid : outer,
              borderWidth: type === 'water' ? 1.5 : 0,
              borderColor: outer,
              borderRadius: grass ? 0 : size,
              borderTopLeftRadius: grass ? size : undefined,
              borderBottomRightRadius: grass ? size : undefined,
              opacity: p.interpolate({ inputRange: [0, 0.12, 1], outputRange: [0, 1, 0] }),
              transform: [
                { translateX: p.interpolate({ inputRange: [0, 1], outputRange: [0, 44 + i * 13] }) },
                { translateY: p.interpolate({ inputRange: [0, 1], outputRange: [0, ((i % 5) - 2) * 15 - (type === 'fire' ? 14 : 0)] }) },
                { rotate: p.interpolate({ inputRange: [0, 1], outputRange: ['0deg', grass ? '260deg' : '0deg'] }) },
              ],
            }}
          />
        )
      })}

      <Animated.View
        style={{
          position: 'absolute',
          left: 0,
          right: 0,
          bottom: 0,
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
