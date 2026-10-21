import { useEffect, useRef } from 'react'
import { Animated, View } from 'react-native'
import { useTheme } from '../../theme/ThemeContext'
import { motion } from '../../theme/tokens'

const SIZE = 26

// Unchecked: an empty ring. Checked: a flat Poké Ball snaps shut, then wobbles
// three times with shrinking swings, like a successful catch.
export function PokeballCheck({ checked }) {
  const { c, h } = useTheme()
  const fill = useRef(new Animated.Value(checked ? 1 : 0)).current
  const wobble = useRef(new Animated.Value(0)).current
  const first = useRef(true)

  useEffect(() => {
    if (first.current) {
      first.current = false
      return
    }
    if (!checked) {
      Animated.timing(fill, { toValue: 0, duration: motion.duration.exit, easing: motion.ease.in, useNativeDriver: true }).start()
      return
    }
    const swing = (to, d) => Animated.timing(wobble, { toValue: to, duration: d, easing: motion.ease.inOut, useNativeDriver: true })
    Animated.sequence([
      Animated.timing(fill, { toValue: 1, duration: 260, easing: motion.ease.spring, useNativeDriver: true }),
      swing(-1, 110),
      swing(0.7, 130),
      swing(-0.35, 120),
      swing(0, 110),
    ]).start()
  }, [checked, fill, wobble])

  return (
    <View style={{ width: SIZE, height: SIZE, borderRadius: SIZE / 2, borderWidth: 1.5, borderColor: checked ? c.ink : c.lineStrong }}>
      <Animated.View
        style={{
          position: 'absolute',
          top: -1.5,
          left: -1.5,
          width: SIZE,
          height: SIZE,
          borderRadius: SIZE / 2,
          overflow: 'hidden',
          opacity: fill,
          transform: [
            { scale: fill.interpolate({ inputRange: [0, 1], outputRange: [0.4, 1] }) },
            { rotate: wobble.interpolate({ inputRange: [-1, 1], outputRange: ['-18deg', '18deg'] }) },
          ],
        }}
      >
        <View style={{ flex: 1, backgroundColor: h.accent }} />
        <View style={{ flex: 1, backgroundColor: c.surface }} />
        <View style={{ position: 'absolute', top: SIZE / 2 - 1, left: 0, right: 0, height: 2, backgroundColor: c.ink }} />
        <View
          style={{
            position: 'absolute',
            top: SIZE / 2 - 4.5,
            left: SIZE / 2 - 4.5,
            width: 9,
            height: 9,
            borderRadius: 4.5,
            backgroundColor: c.surface,
            borderWidth: 2,
            borderColor: c.ink,
          }}
        />
        <View style={{ position: 'absolute', inset: 0, borderRadius: SIZE / 2, borderWidth: 1.5, borderColor: c.ink }} />
      </Animated.View>
    </View>
  )
}
