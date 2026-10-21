import { useEffect, useRef } from 'react'
import { Animated } from 'react-native'
import { useReducedMotion } from '../../hooks/useReducedMotion'
import { motion } from '../../theme/tokens'

// Staggered entrance. Opacity and position run at different rates so the arrival feels layered.
export function Reveal({ index = 0, children, style }) {
  const reduced = useReducedMotion()
  const opacity = useRef(new Animated.Value(0)).current
  const y = useRef(new Animated.Value(14)).current

  useEffect(() => {
    if (reduced) {
      opacity.setValue(1)
      y.setValue(0)
      return
    }
    const delay = index * motion.stagger
    Animated.parallel([
      Animated.timing(opacity, { toValue: 1, duration: 240, delay, easing: motion.ease.out, useNativeDriver: true }),
      Animated.timing(y, { toValue: 0, duration: 420, delay, easing: motion.ease.out, useNativeDriver: true }),
    ]).start()
  }, [reduced, index, opacity, y])

  return <Animated.View style={[style, { opacity, transform: [{ translateY: y }] }]}>{children}</Animated.View>
}
