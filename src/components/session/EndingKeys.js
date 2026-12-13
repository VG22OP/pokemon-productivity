import { useEffect, useRef } from 'react'
import { Platform, StyleSheet, View } from 'react-native'
import { setEndingKeys } from '../../services/shortcuts'
import { useDesktopPrefs } from '../../store/desktopPrefs'
import { AppText } from '../ui/AppText'
import { KeyCap } from '../ui/KeyCap'

// The session-end screen on a computer: Enter takes the main action, Esc closes it (and stops the alarm).
// services/shortcuts.web.js hands the keys here while the screen is open; on a phone this does nothing.
export function useEndingKeys(onConfirm, onBack) {
  const latest = useRef({ onConfirm, onBack })
  latest.current = { onConfirm, onBack }
  useEffect(() => {
    setEndingKeys((action) => (action === 'confirm' ? latest.current.onConfirm() : latest.current.onBack()))
    return () => setEndingKeys(null)
  }, [])
}

// "Enter Start break   Esc Stop alarm", under the buttons, when shortcuts are on.
export function EndingKeyHints({ confirmLabel, backLabel }) {
  const on = useDesktopPrefs((p) => p.shortcuts)
  if (Platform.OS !== 'web' || !on) return null
  return (
    <View style={styles.row} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <View style={styles.pair}>
        <KeyCap label="Enter" quiet />
        <AppText role="caption" tone="ink2">
          {confirmLabel}
        </AppText>
      </View>
      <View style={styles.pair}>
        <KeyCap label="Esc" quiet />
        <AppText role="caption" tone="ink2">
          {backLabel}
        </AppText>
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', justifyContent: 'center', gap: 22 },
  pair: { flexDirection: 'row', alignItems: 'center', gap: 8 },
})
