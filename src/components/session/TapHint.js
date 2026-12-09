import { useEffect, useRef } from 'react'
import { Animated, View } from 'react-native'
import { Ionicons } from '@expo/vector-icons'
import { useTheme } from '../../theme/ThemeContext'
import { motion } from '../../theme/tokens'
import { AppText } from '../ui/AppText'

// The Session-End Stage's one instruction, at the bottom where the thumb rests: a slow pulse, and while the
// alarm rings, a bell that shakes in bursts like an alarm clock. `icon`: Ionicons glyph · `shaking`: alarm on.
export function TapHint({ text, icon, shaking, reduced }) {
  const { c } = useTheme()
  const pulse = useRef(new Animated.Value(0)).current
  const ring = useRef(new Animated.Value(0)).current

  useEffect(() => {
    if (reduced) return
    const glow = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, { toValue: 1, duration: 700, easing: motion.ease.inOut, useNativeDriver: true }),
        Animated.timing(pulse, { toValue: 0, duration: 700, easing: motion.ease.inOut, useNativeDriver: true }),
      ]),
    )
    glow.start()
    return () => glow.stop()
  }, [pulse, reduced])

  useEffect(() => {
    if (reduced || !shaking) return
    const shake = Animated.loop(
      Animated.sequence([...[1, -1, 1, -1, 1, 0].map((v) => Animated.timing(ring, { toValue: v, duration: 70, useNativeDriver: true })), Animated.delay(600)]),
    )
    shake.start()
    return () => {
      shake.stop()
      ring.setValue(0)
    }
  }, [ring, shaking, reduced])

  return (
    <Animated.View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, opacity: reduced ? 1 : pulse.interpolate({ inputRange: [0, 1], outputRange: [0.55, 1] }) }}>
      <Animated.View style={{ transform: [{ rotate: ring.interpolate({ inputRange: [-1, 1], outputRange: ['-18deg', '18deg'] }) }] }}>
        <Ionicons name={icon} size={16} color={c.ink2} />
      </Animated.View>
      <View>
        <AppText role="hud" tone="ink2">
          {text}
        </AppText>
      </View>
    </Animated.View>
  )
}
