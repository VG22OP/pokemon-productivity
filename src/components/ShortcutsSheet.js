import { useEffect, useRef } from 'react'
import { Animated, Pressable, StyleSheet, View } from 'react-native'
import { Ionicons } from '@expo/vector-icons'
import { useUi, closeShortcuts } from '../store/ui'
import { SHORTCUTS } from '../logic/desktopAlerts'
import { useReducedMotion } from '../hooks/useReducedMotion'
import { useTheme } from '../theme/ThemeContext'
import { motion } from '../theme/tokens'
import { AppText } from './ui/AppText'
import { KeyCap } from './ui/KeyCap'

// The keyboard shortcuts, as a card over the app (press ? or Settings > On this computer). Click outside, the
// close button or Esc closes it. Its entrance is split so it settles in rather than appears: the shade fades
// (180 ms), the card rises (280 ms), then each row slides in on its own beat and its keys pop just after.
function Sheet() {
  const { c } = useTheme()
  const reduced = useReducedMotion()
  const shade = useRef(new Animated.Value(reduced ? 1 : 0)).current
  const card = useRef(new Animated.Value(reduced ? 1 : 0)).current
  const rows = useRef(SHORTCUTS.map(() => new Animated.Value(reduced ? 1 : 0))).current
  const keys = useRef(SHORTCUTS.map(() => new Animated.Value(reduced ? 1 : 0))).current

  useEffect(() => {
    if (reduced) return
    Animated.parallel([
      Animated.timing(shade, { toValue: 1, duration: 180, easing: motion.ease.out, useNativeDriver: true }),
      Animated.timing(card, { toValue: 1, duration: 280, delay: 40, easing: motion.ease.out, useNativeDriver: true }),
      ...rows.map((v, i) => Animated.timing(v, { toValue: 1, duration: 200, delay: 140 + i * 45, easing: motion.ease.out, useNativeDriver: true })),
      ...keys.map((v, i) => Animated.timing(v, { toValue: 1, duration: 240, delay: 200 + i * 45, easing: motion.ease.out, useNativeDriver: true })),
    ]).start()
  }, [reduced, shade, card, rows, keys])

  return (
    <Animated.View style={[StyleSheet.absoluteFill, styles.root, { opacity: shade }]} accessibilityViewIsModal>
      <Pressable style={StyleSheet.absoluteFill} onPress={closeShortcuts} accessibilityLabel="Close keyboard shortcuts" />
      <Animated.View
        accessibilityRole="dialog"
        accessibilityLabel="Keyboard shortcuts"
        style={[
          styles.card,
          { backgroundColor: c.surface, borderColor: c.lineStrong },
          { opacity: card, transform: [{ translateY: card.interpolate({ inputRange: [0, 1], outputRange: [24, 0] }) }, { scale: card.interpolate({ inputRange: [0, 1], outputRange: [0.97, 1] }) }] },
        ]}
      >
        <View style={styles.head}>
          <Ionicons name="keypad-outline" size={18} color={c.ink} />
          <AppText role="bodyStrong" style={{ flex: 1 }}>
            Keyboard shortcuts
          </AppText>
          <Pressable
            onPress={closeShortcuts}
            accessibilityRole="button"
            accessibilityLabel="Close"
            style={({ hovered, pressed }) => [styles.close, { backgroundColor: hovered || pressed ? c.sunken : 'transparent' }]}
          >
            <Ionicons name="close" size={18} color={c.ink2} />
          </Pressable>
        </View>
        {SHORTCUTS.map((s, i) => (
          <Animated.View
            key={s.action}
            style={[styles.row, { borderTopColor: c.line, opacity: rows[i], transform: [{ translateX: rows[i].interpolate({ inputRange: [0, 1], outputRange: [-8, 0] }) }] }]}
            accessibilityLabel={`${s.keys.join(' or ')}: ${s.action}`}
          >
            <Animated.View style={[styles.keys, { transform: [{ scale: keys[i].interpolate({ inputRange: [0, 1], outputRange: [0.85, 1] }) }] }]}>
              {s.keys.map((k) => (
                <KeyCap key={k} label={k} />
              ))}
            </Animated.View>
            <AppText tone="ink2" style={{ flex: 1 }}>
              {s.action}
            </AppText>
          </Animated.View>
        ))}
        <AppText role="caption" tone="ink3" style={{ paddingTop: 12 }}>
          Never while you type in a field. Turn them off in Settings › On this computer.
        </AppText>
      </Animated.View>
    </Animated.View>
  )
}

export function ShortcutsSheet() {
  const open = useUi((u) => u.shortcuts)
  return open ? <Sheet /> : null
}

const styles = StyleSheet.create({
  root: { zIndex: 95, elevation: 95, backgroundColor: 'rgba(4, 6, 10, 0.6)', alignItems: 'center', justifyContent: 'center', padding: 20 },
  card: { width: '100%', maxWidth: 440, borderRadius: 22, borderWidth: 1, paddingHorizontal: 20, paddingTop: 16, paddingBottom: 18 },
  head: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingBottom: 12 },
  close: { width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 11, borderTopWidth: StyleSheet.hairlineWidth },
  keys: { flexDirection: 'row', gap: 4, width: 104 },
})
