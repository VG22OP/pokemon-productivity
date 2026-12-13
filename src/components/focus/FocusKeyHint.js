import { useEffect, useRef } from 'react'
import { Animated, Platform, Pressable, StyleSheet } from 'react-native'
import { useDesktopPrefs } from '../../store/desktopPrefs'
import { openShortcuts } from '../../store/ui'
import { useLayout } from '../../hooks/useLayout'
import { motion } from '../../theme/tokens'
import { AppText } from '../ui/AppText'
import { KeyCap } from '../ui/KeyCap'

// Under the timer button on a computer: "Space start · pause   ? shortcuts". Quiet until hovered; a click opens the
// full list. Not on phone-sized windows (likely touch) or with shortcuts turned off.
export function FocusKeyHint({ running }) {
  const on = useDesktopPrefs((p) => p.shortcuts)
  const { kind } = useLayout()
  const v = useRef(new Animated.Value(0)).current
  const show = Platform.OS === 'web' && on && kind !== 'phone'

  useEffect(() => {
    if (show) Animated.timing(v, { toValue: 1, duration: 320, delay: 600, easing: motion.ease.out, useNativeDriver: true }).start()
  }, [show, v])

  if (!show) return null
  return (
    <Animated.View style={{ opacity: v, alignItems: 'center' }}>
      <Pressable
        onPress={openShortcuts}
        accessibilityRole="button"
        accessibilityLabel="Keyboard shortcuts"
        style={({ hovered }) => [styles.row, { opacity: hovered ? 1 : 0.6 }]}
      >
        <KeyCap label="Space" />
        <AppText role="caption" tone="ink2">
          {running ? 'pause' : 'start'}
        </AppText>
        <KeyCap label="?" />
        <AppText role="caption" tone="ink2">
          shortcuts
        </AppText>
      </Pressable>
    </Animated.View>
  )
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingVertical: 6, paddingHorizontal: 10, borderRadius: 12 },
})
