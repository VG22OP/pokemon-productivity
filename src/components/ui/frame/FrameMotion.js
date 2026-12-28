import { useEffect, useRef } from 'react'
import { Animated, StyleSheet, View } from 'react-native'
import Svg, { Path } from 'react-native-svg'
import { motion } from '../../../theme/tokens'
import { FRAME, innerInset, innerRadius } from './geometry'

// The moving parts of the upper tiers, each a small segment on its own clock so they never pulse in step.
// Only transform and opacity move. FrameArt draws none of the motion when reduced motion is asked for.

export function Twinkle({ left, top, size, delay, duration }) {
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
export function Glint({ size, pause = 2300 }) {
  const v = useRef(new Animated.Value(0)).current
  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(v, { toValue: 1, duration: 900, easing: motion.ease.inOut, useNativeDriver: true }),
        Animated.delay(pause),
        Animated.timing(v, { toValue: 0, duration: 0, useNativeDriver: true }),
      ]),
    )
    loop.start()
    return () => loop.stop()
  }, [v, pause])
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
export function Glow({ size, color, animated }) {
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

// A light that travels round the band, one side at a time, each side at its own pace.
function Orbit({ size }) {
  const v = useRef(new Animated.Value(0)).current
  useEffect(() => {
    const leg = (toValue, duration) => Animated.timing(v, { toValue, duration, easing: motion.ease.inOut, useNativeDriver: true })
    const loop = Animated.loop(Animated.sequence([leg(1, 900), leg(2, 700), leg(3, 1100), leg(4, 800), Animated.delay(600), leg(0, 0)]))
    loop.start()
    return () => loop.stop()
  }, [v])
  const width = Math.max(6, size * 0.14)
  const a = innerInset(size) / 2 - width / 2 // centred on the band
  const b = size - innerInset(size) / 2 - width / 2
  const inputRange = [0, 1, 2, 3, 4]
  const transform = [{ translateX: v.interpolate({ inputRange, outputRange: [a, b, b, a, a] }) }, { translateY: v.interpolate({ inputRange, outputRange: [a, a, b, b, a] }) }]
  return (
    <Animated.View style={{ position: 'absolute', left: 0, top: 0, width, height: width, transform }}>
      <Svg width={width} height={width} viewBox="0 0 24 24">
        <Path d="M12 0C13 8 16 11 24 12C16 13 13 16 12 24C11 16 8 13 0 12C8 11 11 8 12 0Z" fill="#FFFFFF" />
      </Svg>
    </Animated.View>
  )
}

// Movement the higher tiers add on top of the glow, glint and twinkles.
export function ExtraMotion({ size, moves }) {
  return (
    <>
      {moves.includes('gemSparks') && (
        <>
          <Twinkle left={size * 0.01} top={size * 0.01} size={size * 0.11} delay={600} duration={900} />
          <Twinkle left={size * 0.87} top={size * 0.87} size={size * 0.11} delay={2100} duration={1100} />
        </>
      )}
      {moves.includes('orbit') && <Orbit size={size} />}
      {moves.includes('crownSpark') && <Twinkle left={size * 0.44} top={size * -0.12} size={size * 0.12} delay={1900} duration={2100} />}
    </>
  )
}
