import { useCallback, useEffect, useRef } from 'react'
import { Animated, Pressable, View } from 'react-native'
import { Ionicons } from '@expo/vector-icons'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { useUi, dismissToast } from '../store/ui'
import { useTheme } from '../theme/ThemeContext'
import { motion, radius } from '../theme/tokens'
import { feedback } from '../services/feedback'
import { AppText } from './ui/AppText'

const TAB_BAR_HEIGHT = 60
const HOLD_MS = 1500 // a plain toast
const ACTION_HOLD_MS = 6000 // one with a button: time to read it and reach for it

// Ink pill with a pixel label. Comes in as three parts on their own clocks, so it feels placed rather than
// switched on: the pill rises (300 ms), its icon pops a beat later, and its button (if any) slides in last.
// Holds, then sinks out (150 ms ease-in). Hovering it with a mouse holds it on screen until the pointer leaves.
function Toast({ toast }) {
  const { c, h } = useTheme()
  const pill = useRef(new Animated.Value(0)).current
  const icon = useRef(new Animated.Value(0)).current
  const button = useRef(new Animated.Value(0)).current
  const hold = useRef(null)
  const leaving = useRef(false)
  const action = toast.action

  const leave = useCallback(() => {
    if (leaving.current) return
    leaving.current = true
    clearTimeout(hold.current)
    Animated.timing(pill, { toValue: 0, duration: 150, easing: motion.ease.in, useNativeDriver: true }).start(() => dismissToast(toast.id))
  }, [pill, toast.id])

  const waitThenLeave = useCallback(() => {
    clearTimeout(hold.current)
    hold.current = setTimeout(leave, toast.hold ?? (action ? ACTION_HOLD_MS : HOLD_MS))
  }, [leave, toast.hold, action])

  useEffect(() => {
    Animated.parallel([
      Animated.timing(pill, { toValue: 1, duration: 300, easing: motion.ease.out, useNativeDriver: true }),
      Animated.timing(icon, { toValue: 1, duration: 240, delay: 90, easing: motion.ease.out, useNativeDriver: true }),
      Animated.timing(button, { toValue: 1, duration: 260, delay: 160, easing: motion.ease.out, useNativeDriver: true }),
    ]).start()
    waitThenLeave()
    return () => clearTimeout(hold.current)
  }, [pill, icon, button, waitThenLeave])

  const run = () => {
    feedback.tap()
    action.run()
    leave()
  }

  return (
    <Animated.View
      accessibilityRole="alert"
      accessibilityLiveRegion="polite"
      pointerEvents={action ? 'auto' : 'none'}
      style={{
        opacity: pill,
        transform: [
          { translateY: pill.interpolate({ inputRange: [0, 1], outputRange: [16, 0] }) },
          { scale: pill.interpolate({ inputRange: [0, 1], outputRange: [0.96, 1] }) },
        ],
      }}
    >
      <Pressable
        disabled={!action}
        onHoverIn={() => clearTimeout(hold.current)}
        onHoverOut={() => !leaving.current && waitThenLeave()}
        style={{ flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 34, paddingLeft: 14, paddingRight: action ? 5 : 14, borderRadius: radius.pill, backgroundColor: c.inverse }}
      >
        <Animated.View style={{ opacity: icon, transform: [{ scale: icon.interpolate({ inputRange: [0, 1], outputRange: [0.4, 1] }) }] }}>
          {toast.icon ? <Ionicons name={toast.icon} size={14} color={h.accent} /> : <View style={{ width: 6, height: 6, borderRadius: 1, backgroundColor: h.accent }} />}
        </Animated.View>
        <AppText role="hudLarge" tone="onInverse">
          {toast.text}
        </AppText>
        {action && (
          <Animated.View style={{ opacity: button, transform: [{ translateX: button.interpolate({ inputRange: [0, 1], outputRange: [-6, 0] }) }] }}>
            <Pressable
              onPress={run}
              accessibilityRole="button"
              accessibilityLabel={action.label}
              style={({ hovered, pressed }) => ({
                height: 26,
                paddingHorizontal: 12,
                marginVertical: 4,
                borderRadius: radius.pill,
                justifyContent: 'center',
                backgroundColor: h.accent,
                opacity: pressed ? 0.75 : hovered ? 0.9 : 1,
                transform: [{ scale: pressed ? 0.96 : 1 }],
              })}
            >
              <AppText role="hud" style={{ color: '#FFFFFF' }}>
                {action.label}
              </AppText>
            </Pressable>
          </Animated.View>
        )}
      </Pressable>
    </Animated.View>
  )
}

// aboveTabBar: the bottom tab bar is showing (phone and tablet layouts), so toasts sit just above it
export function ToastHost({ aboveTabBar = true }) {
  const insets = useSafeAreaInsets()
  const toasts = useUi((u) => u.toasts)
  return (
    // newest toast is nearest the thumb; only toasts with a button take clicks
    <View
      pointerEvents="box-none"
      style={{ position: 'absolute', bottom: insets.bottom + (aboveTabBar ? TAB_BAR_HEIGHT : 0) + 12, left: 0, right: 0, alignItems: 'center', gap: 6, zIndex: 40 }}
    >
      {toasts.map((t) => (
        <Toast key={t.id} toast={t} />
      ))}
    </View>
  )
}
