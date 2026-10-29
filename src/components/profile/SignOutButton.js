import { StyleSheet, View } from 'react-native'
import { Ionicons } from '@expo/vector-icons'
import { useTheme } from '../../theme/ThemeContext'
import { radius } from '../../theme/tokens'
import { AppText } from '../ui/AppText'
import { PokeballIcon } from '../ui/PokeballIcon'
import { PressableScale } from '../ui/PressableScale'

// Sign out as its own card: a Poké Ball tile, the action, and a reassurance that nothing is lost.
// The red is a soft tint (not a solid fill) so it reads as careful, not alarming.
export function SignOutButton({ onPress }) {
  const { c } = useTheme()
  return (
    <PressableScale onPress={onPress} label="Sign out. Your progress stays saved." scaleTo={0.98}>
      <View style={[styles.card, { backgroundColor: `${c.danger}14`, borderColor: `${c.danger}40` }]}>
        <View style={[styles.tile, { backgroundColor: `${c.danger}24` }]}>
          <PokeballIcon size={24} color={c.danger} />
        </View>
        <View style={{ flex: 1, gap: 3 }}>
          <AppText role="bodyStrong" style={{ color: c.danger }}>
            Sign out
          </AppText>
          <AppText role="hud" tone="ink3" fit>
            Your progress stays saved
          </AppText>
        </View>
        <Ionicons name="exit-outline" size={20} color={c.danger} />
      </View>
    </PressableScale>
  )
}

const styles = StyleSheet.create({
  card: { flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 72, paddingHorizontal: 14, paddingVertical: 12, borderRadius: radius.panel, borderWidth: 1 },
  tile: { width: 44, height: 44, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
})
