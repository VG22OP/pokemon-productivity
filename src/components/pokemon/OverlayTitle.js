import { useEffect, useRef } from 'react'
import { Animated, View } from 'react-native'
import { motion } from '../../theme/tokens'
import { AppText } from '../ui/AppText'

const PAPER = '#F5F6F7'

// Centred headline block for full-screen moments: kicker chip, one-line title, one-line caption.
// Each line keeps to a single line (shrinks instead of wrapping) inside a fixed-height area,
// so switching phases never shifts the layout. Three clocks: chip springs in (300ms),
// title rises 90ms later (360ms), caption fades last (240ms at 200ms).
export function OverlayTitle({ kicker, title, caption, chipColor = 'rgba(245,246,247,0.12)', chipText = PAPER }) {
  const chip = useRef(new Animated.Value(0)).current
  const head = useRef(new Animated.Value(0)).current
  const sub = useRef(new Animated.Value(0)).current

  useEffect(() => {
    Animated.parallel([
      Animated.timing(chip, { toValue: 1, duration: 300, easing: motion.ease.spring, useNativeDriver: true }),
      Animated.timing(head, { toValue: 1, duration: 360, delay: 90, easing: motion.ease.out, useNativeDriver: true }),
      Animated.timing(sub, { toValue: 1, duration: 240, delay: 200, easing: motion.ease.out, useNativeDriver: true }),
    ]).start()
  }, [chip, head, sub])

  return (
    <View style={{ height: 112, alignItems: 'center', justifyContent: 'center', gap: 10 }} accessibilityRole="header" accessibilityLabel={`${title}. ${caption}`}>
      <Animated.View
        style={{
          paddingHorizontal: 10,
          height: 24,
          justifyContent: 'center',
          borderRadius: 12,
          backgroundColor: chipColor,
          opacity: chip,
          transform: [{ scale: chip.interpolate({ inputRange: [0, 1], outputRange: [0.6, 1] }) }],
        }}
      >
        <AppText role="hud" style={{ color: chipText }}>
          {kicker}
        </AppText>
      </Animated.View>
      <Animated.View style={{ alignSelf: 'stretch', opacity: head, transform: [{ translateY: head.interpolate({ inputRange: [0, 1], outputRange: [12, 0] }) }] }}>
        <AppText role="title" fit style={{ color: PAPER, textAlign: 'center' }}>
          {title}
        </AppText>
      </Animated.View>
      <Animated.View style={{ alignSelf: 'stretch', opacity: sub }}>
        <AppText role="label" fit style={{ color: 'rgba(245,246,247,0.6)', textAlign: 'center' }}>
          {caption}
        </AppText>
      </Animated.View>
    </View>
  )
}
