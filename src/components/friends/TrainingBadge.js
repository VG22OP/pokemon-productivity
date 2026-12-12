import { useEffect, useRef } from 'react'
import { Animated, StyleSheet } from 'react-native'
import { useTheme } from '../../theme/ThemeContext'
import { motion } from '../../theme/tokens'
import { AppText } from '../ui/AppText'
import { LiveDot } from './LiveDot'

// "Training" beside a friend who has a focus session running. The pill springs in once; the dot (LiveDot)
// keeps its own breathing and ripple beats after that.
export function TrainingBadge() {
  const { h } = useTheme()
  const enter = useRef(new Animated.Value(0)).current

  useEffect(() => {
    Animated.timing(enter, { toValue: 1, duration: 360, easing: motion.ease.spring, useNativeDriver: true }).start()
  }, [enter])

  return (
    <Animated.View
      accessibilityLabel="Training now"
      style={[styles.pill, { backgroundColor: h.soft, opacity: enter, transform: [{ scale: enter.interpolate({ inputRange: [0, 1], outputRange: [0.85, 1] }) }] }]}
    >
      <LiveDot color={h.accent} />
      <AppText role="label" style={{ color: h.accentInk }}>
        Training
      </AppText>
    </Animated.View>
  )
}

const styles = StyleSheet.create({
  pill: { flexDirection: 'row', alignItems: 'center', gap: 6, height: 26, paddingHorizontal: 10, borderRadius: 13, alignSelf: 'flex-start' },
})
