import { useEffect, useRef } from 'react'
import { Animated, View } from 'react-native'
import { useTheme } from '../../theme/ThemeContext'
import { motion, radius } from '../../theme/tokens'
import { AppText } from './AppText'

const SEGMENTS = 20

// Each segment lights up on its own short delay, so a gain of EXP reads as a ripple
// travelling along the bar rather than one block filling.
function Segment({ on, delay }) {
  const { c, h } = useTheme()
  const v = useRef(new Animated.Value(on ? 1 : 0)).current
  useEffect(() => {
    Animated.timing(v, {
      toValue: on ? 1 : 0,
      duration: on ? 220 : 120,
      delay: on ? delay : 0,
      easing: on ? motion.ease.out : motion.ease.in,
      useNativeDriver: true,
    }).start()
  }, [on, delay, v])
  return (
    <View style={{ flex: 1, height: 8, borderRadius: 2, backgroundColor: c.sunken, overflow: 'hidden' }}>
      <Animated.View
        style={{ flex: 1, backgroundColor: h.accent, opacity: v, transform: [{ scaleY: v.interpolate({ inputRange: [0, 1], outputRange: [0.4, 1] }) }] }}
      />
    </View>
  )
}

// GBA-style EXP bar: a dark "EXP" tab followed by the segmented gauge.
export function ExpBar({ value }) {
  const { c } = useTheme()
  const filled = Math.round(Math.min(1, Math.max(0, value)) * SEGMENTS)
  const prev = useRef(filled)
  const from = filled > prev.current ? prev.current : filled
  useEffect(() => {
    prev.current = filled
  }, [filled])

  return (
    <View
      style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}
      accessibilityRole="progressbar"
      accessibilityLabel="Experience"
      accessibilityValue={{ min: 0, max: 100, now: Math.round(value * 100) }}
    >
      <View style={{ backgroundColor: c.inverse, borderRadius: radius.chip, paddingHorizontal: 5, paddingVertical: 2 }}>
        <AppText role="hud" tone="onInverse">
          Exp
        </AppText>
      </View>
      <View style={{ flex: 1, flexDirection: 'row', gap: 2 }}>
        {Array.from({ length: SEGMENTS }, (_, i) => (
          <Segment key={i} on={i < filled} delay={Math.max(0, i - from) * 35} />
        ))}
      </View>
    </View>
  )
}
