import { useEffect, useRef } from 'react'
import { Animated, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { useUi, dismissToast } from '../store/ui'
import { useTheme } from '../theme/ThemeContext'
import { motion, radius } from '../theme/tokens'
import { AppText } from './ui/AppText'

const TAB_BAR_HEIGHT = 60

// Ink pill with a pixel label. Rises in 300ms ease-out, holds, sinks out 150ms ease-in.
function Toast({ toast }) {
  const { c, h } = useTheme()
  const v = useRef(new Animated.Value(0)).current

  useEffect(() => {
    Animated.sequence([
      Animated.timing(v, { toValue: 1, duration: 300, easing: motion.ease.out, useNativeDriver: true }),
      Animated.timing(v, { toValue: 0, duration: 150, delay: 1500, easing: motion.ease.in, useNativeDriver: true }),
    ]).start(() => dismissToast(toast.id))
  }, [toast.id, v])

  return (
    <Animated.View
      accessibilityRole="alert"
      accessibilityLiveRegion="polite"
      style={{
        opacity: v,
        transform: [
          { translateY: v.interpolate({ inputRange: [0, 1], outputRange: [16, 0] }) },
          { scale: v.interpolate({ inputRange: [0, 1], outputRange: [0.96, 1] }) },
        ],
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
        height: 34,
        paddingHorizontal: 14,
        borderRadius: radius.pill,
        backgroundColor: c.inverse,
      }}
    >
      <View style={{ width: 6, height: 6, borderRadius: 1, backgroundColor: h.accent }} />
      <AppText role="hudLarge" tone="onInverse">
        {toast.text}
      </AppText>
    </Animated.View>
  )
}

// aboveTabBar: the bottom tab bar is showing (phone and tablet layouts), so toasts sit just above it
export function ToastHost({ aboveTabBar = true }) {
  const insets = useSafeAreaInsets()
  const toasts = useUi((u) => u.toasts)
  return (
    // newest toast is nearest the thumb
    <View
      pointerEvents="none"
      style={{ position: 'absolute', bottom: insets.bottom + (aboveTabBar ? TAB_BAR_HEIGHT : 0) + 12, left: 0, right: 0, alignItems: 'center', gap: 6, zIndex: 40 }}
    >
      {toasts.map((t) => (
        <Toast key={t.id} toast={t} />
      ))}
    </View>
  )
}
