import { useCallback, useEffect, useRef, useState } from 'react'
import { Animated, Pressable, View } from 'react-native'
import { useReducedMotion } from '../../hooks/useReducedMotion'
import { useTheme } from '../../theme/ThemeContext'
import { motion } from '../../theme/tokens'
import { dexNumber } from '../../data/sprites'
import { feedback } from '../../services/feedback'
import { AppText } from '../ui/AppText'
import { Sparkles } from '../ui/Sparkles'
import { PokemonSprite } from './PokemonSprite'
import { AttackEffect } from './AttackEffect'

const ART_SCALE = [0.6, 0.68, 0.76] // artwork grows with each evolution

const loop = (value, duration) =>
  Animated.loop(
    Animated.sequence([
      Animated.timing(value, { toValue: 1, duration, easing: motion.ease.inOut, useNativeDriver: true }),
      Animated.timing(value, { toValue: 0, duration, easing: motion.ease.inOut, useNativeDriver: true }),
    ]),
  )

// The field-guide plate: official artwork centred on one flat disc of type colour.
// Idle motion runs on three unrelated clocks (disc 5s, float 3.2s, breath 2.4s).
// Tap: the Pokémon cries and hops. levelKey: sparkle burst + a little jump.
export function Plate({ line, stage, size = 280, annotate = true, attackKey, levelKey, interactive = true }) {
  const { c, habitatOf } = useTheme()
  const h = habitatOf(line.type)
  const reduced = useReducedMotion()
  const disc = useRef(new Animated.Value(0)).current
  const float = useRef(new Animated.Value(0)).current
  const breath = useRef(new Animated.Value(0)).current
  const hop = useRef(new Animated.Value(0)).current
  const lastAttack = useRef(attackKey)
  const lastLevel = useRef(levelKey)
  const [attacking, setAttacking] = useState(false)
  const [burst, setBurst] = useState(0)

  useEffect(() => {
    if (reduced) return
    const loops = [loop(disc, 2500), loop(float, 1600), loop(breath, 1200)]
    loops.forEach((l) => l.start())
    return () => loops.forEach((l) => l.stop())
  }, [reduced, disc, float, breath])

  const jump = useCallback(
    (height = 1) =>
      Animated.sequence([
        Animated.timing(hop, { toValue: height, duration: 150, easing: motion.ease.out, useNativeDriver: true }),
        Animated.timing(hop, { toValue: 0, duration: 320, easing: motion.ease.spring, useNativeDriver: true }),
      ]).start(),
    [hop],
  )

  useEffect(() => {
    if (attackKey !== undefined && attackKey !== lastAttack.current) {
      lastAttack.current = attackKey
      setAttacking(true)
    }
  }, [attackKey])

  useEffect(() => {
    if (levelKey !== undefined && levelKey !== lastLevel.current) {
      lastLevel.current = levelKey
      setBurst((b) => b + 1)
      jump(1.2)
    }
  }, [levelKey, jump])

  const onDone = useCallback(() => setAttacking(false), [])

  const onTap = () => {
    feedback.cry(line.ids[stage])
    jump()
  }

  const discSize = size * 0.84
  const art = size * ART_SCALE[stage]
  const lift = Animated.add(
    float.interpolate({ inputRange: [0, 1], outputRange: [0, -7] }),
    hop.interpolate({ inputRange: [0, 1], outputRange: [0, -24] }),
  )

  return (
    <Pressable
      onPress={interactive ? onTap : undefined}
      disabled={!interactive}
      accessibilityRole="button"
      accessibilityLabel={`${line.names[stage]}. Tap to hear its cry.`}
      style={{ height: size, width: '100%', alignItems: 'center', justifyContent: 'center' }}
    >
      <Animated.View
        style={{
          position: 'absolute',
          width: discSize,
          height: discSize,
          borderRadius: discSize / 2,
          backgroundColor: h.disc,
          transform: [{ scale: disc.interpolate({ inputRange: [0, 1], outputRange: [0.985, 1.015] }) }],
        }}
      />

      {/* contact shadow under the feet; it shrinks as the body floats up */}
      <Animated.View
        style={{
          position: 'absolute',
          top: size / 2 + art * 0.42,
          width: art * 0.46,
          height: 10,
          borderRadius: 5,
          backgroundColor: c.ink,
          opacity: 0.08,
          transform: [{ scaleX: float.interpolate({ inputRange: [0, 1], outputRange: [1, 0.86] }) }],
        }}
      />

      <Animated.View
        style={{
          width: art,
          height: art,
          transformOrigin: 'bottom',
          transform: [{ translateY: lift }, { scaleY: breath.interpolate({ inputRange: [0, 1], outputRange: [1, 1.018] }) }],
        }}
      >
        <PokemonSprite id={line.ids[stage]} size={art} />
      </Animated.View>

      {annotate && (
        <View pointerEvents="none" style={{ position: 'absolute', top: 0, left: 0, right: 0, flexDirection: 'row', justifyContent: 'space-between' }}>
          <AppText role="hud" tone="ink3">
            {dexNumber(line.ids[stage])}
          </AppText>
          <AppText role="hud" style={{ color: h.accentInk }}>
            {line.type}
          </AppText>
        </View>
      )}

      {burst > 0 && <Sparkles key={burst} playKey={burst} count={12} radius={discSize * 0.5} color={h.accent} />}
      {attacking && <AttackEffect line={line} stage={stage} onDone={onDone} />}
    </Pressable>
  )
}
