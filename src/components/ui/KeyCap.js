import { StyleSheet, View } from 'react-native'
import { useTheme } from '../../theme/ThemeContext'
import { AppText } from './AppText'

// A keyboard key, drawn as a small raised cap: "Space", "Esc", "1". For shortcut hints on a computer.
// quiet: on a dark overlay, with lighter edges.
export function KeyCap({ label, quiet }) {
  const { c } = useTheme()
  return (
    <View
      style={[
        styles.cap,
        quiet
          ? { backgroundColor: 'rgba(255, 255, 255, 0.08)', borderColor: 'rgba(255, 255, 255, 0.16)', borderBottomColor: 'rgba(0, 0, 0, 0.6)' }
          : { backgroundColor: c.surface, borderColor: c.lineStrong, borderBottomColor: c.lineStrong },
      ]}
    >
      <AppText role="hud" tone={quiet ? 'ink2' : 'ink'}>
        {label}
      </AppText>
    </View>
  )
}

const styles = StyleSheet.create({
  cap: { minWidth: 26, height: 24, paddingHorizontal: 7, borderRadius: 6, borderWidth: 1, borderBottomWidth: 3, alignItems: 'center', justifyContent: 'center' },
})
