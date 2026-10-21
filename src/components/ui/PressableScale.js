import { useRef } from 'react'
import { Animated, Pressable } from 'react-native'
import { motion } from '../../theme/tokens'
import { feedback as fb } from '../../services/feedback'

// Anything clickable depresses to 0.96 (100ms) and springs back (200ms). 40px minimum hit target.
// feedback: which shared feedback to fire on press ('tap' by default, or null for none).
export function PressableScale({
  onPress,
  disabled,
  children,
  style,
  containerStyle,
  feedback = 'tap',
  scaleTo = 0.96,
  label,
  role = 'button',
  hitSlop = 4,
  ...rest
}) {
  const scale = useRef(new Animated.Value(1)).current

  const animate = (toValue, duration) =>
    Animated.timing(scale, { toValue, duration, easing: motion.ease.spring, useNativeDriver: true }).start()

  const handlePress = (e) => {
    if (feedback) fb[feedback]()
    onPress?.(e)
  }

  return (
    <Pressable
      onPress={handlePress}
      onPressIn={() => animate(scaleTo, motion.duration.press)}
      onPressOut={() => animate(1, motion.duration.release)}
      disabled={disabled}
      hitSlop={hitSlop}
      style={containerStyle}
      accessibilityRole={role}
      accessibilityLabel={label}
      accessibilityState={{ disabled: !!disabled }}
      {...rest}
    >
      <Animated.View style={[{ minWidth: 40, minHeight: 40 }, style, { opacity: disabled ? 0.4 : 1, transform: [{ scale }] }]}>
        {children}
      </Animated.View>
    </Pressable>
  )
}
