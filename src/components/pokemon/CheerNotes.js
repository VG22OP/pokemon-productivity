import { useEffect, useRef } from 'react'
import { Animated, StyleSheet, View } from 'react-native'
import { Ionicons } from '@expo/vector-icons'
import { motion } from '../../theme/tokens'

// Music notes that float up from a celebrating Pokémon (StageArena's victory dance). Each note has its own
// start, speed, drift and tilt, so they rise like a little tune rather than a row. Fills its parent: place it
// over the sprite's box. Plays once each time `playKey` changes to a new value above 0.
const NOTES = [
  { icon: 'musical-note', x: -0.32, size: 22, delay: 0, ms: 1300, rise: 84, drift: -16, tilt: -18 },
  { icon: 'musical-notes', x: 0.3, size: 26, delay: 260, ms: 1500, rise: 96, drift: 14, tilt: 14 },
  { icon: 'musical-note', x: 0.05, size: 18, delay: 620, ms: 1150, rise: 72, drift: -8, tilt: 10 },
  { icon: 'musical-notes', x: -0.42, size: 20, delay: 1050, ms: 1250, rise: 80, drift: -12, tilt: -12 },
  { icon: 'musical-note', x: 0.4, size: 22, delay: 1450, ms: 1200, rise: 78, drift: 12, tilt: 16 },
]

export function CheerNotes({ playKey, width, color }) {
  const values = useRef(NOTES.map(() => new Animated.Value(0))).current

  useEffect(() => {
    if (!playKey) return
    const anims = NOTES.map((n, i) => {
      values[i].setValue(0)
      return Animated.timing(values[i], { toValue: 1, duration: n.ms, delay: n.delay, easing: motion.ease.out, useNativeDriver: true })
    })
    anims.forEach((a) => a.start())
    return () => anims.forEach((a) => a.stop())
  }, [playKey, values])

  if (!playKey) return null
  return (
    <View pointerEvents="none" style={[StyleSheet.absoluteFill, { alignItems: 'center' }]}>
      {NOTES.map((n, i) => {
        const v = values[i]
        return (
          <Animated.View
            key={i}
            style={{
              position: 'absolute',
              top: 0,
              opacity: v.interpolate({ inputRange: [0, 0.15, 0.7, 1], outputRange: [0, 1, 1, 0] }),
              transform: [
                { translateX: v.interpolate({ inputRange: [0, 1], outputRange: [n.x * width, n.x * width + n.drift] }) },
                { translateY: v.interpolate({ inputRange: [0, 1], outputRange: [0, -n.rise] }) },
                { scale: v.interpolate({ inputRange: [0, 0.25, 1], outputRange: [0.4, 1, 0.85] }) },
                { rotate: v.interpolate({ inputRange: [0, 0.5, 1], outputRange: ['0deg', `${n.tilt}deg`, `${-n.tilt / 2}deg`] }) },
              ],
            }}
          >
            <Ionicons name={n.icon} size={n.size} color={color} />
          </Animated.View>
        )
      })}
    </View>
  )
}
