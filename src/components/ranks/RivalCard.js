import { StyleSheet, View } from 'react-native'
import { useTheme } from '../../theme/ThemeContext'
import { radius } from '../../theme/tokens'
import { AppText } from '../ui/AppText'

// The empty Friends board's headline card: a wide panel with a short, in-world pep talk.
export function RivalCard() {
  const { c, h } = useTheme()
  return (
    <View
      style={[styles.card, { backgroundColor: h.disc, borderColor: c.lineStrong }]}
      accessible
      accessibilityLabel="Every great trainer needs a rival. Train together, rank up, evolve."
    >
      <AppText role="hud" style={{ color: h.accentInk }}>
        Rival wanted
      </AppText>
      <View style={{ gap: 6 }}>
        <AppText role="heading" style={{ color: c.ink }}>
          Every great trainer needs a rival.
        </AppText>
        <AppText role="caption" tone="ink2">
          Train together. Rank up. Evolve.
        </AppText>
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  card: {
    alignSelf: 'stretch',
    minHeight: 120,
    borderRadius: radius.panel,
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 18,
    paddingVertical: 16,
    justifyContent: 'space-between',
    gap: 12,
    marginBottom: 6,
  },
})
