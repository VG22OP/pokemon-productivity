import { StyleSheet, View } from 'react-native'
import { Ionicons } from '@expo/vector-icons'
import { useTheme } from '../../theme/ThemeContext'
import { radius } from '../../theme/tokens'
import { AppText } from '../ui/AppText'
import { Button } from '../ui/Button'
import { Reveal } from '../ui/Reveal'

// Who earns the EXP. On a line set aside: the action that makes it the partner, and what that does.
// On the partner's own line: a quiet statement that it already is. `name` and `level` are the line's
// current standing; `current` is the partner's name now. Keyed by state, so changing replays the entrance,
// with the card and its detail arriving at their own rates.
export function PartnerCard({ name, level, isPartner, current, onChoose }) {
  const { h } = useTheme()
  if (isPartner) {
    return (
      <Reveal key="partner" style={[styles.card, { backgroundColor: h.soft }]}>
        <View style={[styles.icon, { backgroundColor: h.accent }]}>
          <Ionicons name="flash" size={20} color="#FFFFFF" />
        </View>
        <Reveal index={1} style={{ flex: 1, gap: 2 }}>
          <AppText role="bodyStrong" fit>
            {name} is your partner
          </AppText>
          <AppText role="caption" tone="ink2" fit>
            {`Lv${level} · Earns all your session EXP`}
          </AppText>
        </Reveal>
      </Reveal>
    )
  }
  return (
    <Reveal key="train" style={{ gap: 10 }}>
      <Button title={`Train ${name}`} icon="flash" size="large" shape="rounded" feedback="select" onPress={onChoose} />
      <Reveal index={1}>
        <AppText role="caption" tone="ink2" style={{ textAlign: 'center' }}>
          {`Lv${level} · Your session EXP goes to ${name} from now on. ${current} keeps its level.`}
        </AppText>
      </Reveal>
    </Reveal>
  )
}

const styles = StyleSheet.create({
  card: { flexDirection: 'row', alignItems: 'center', gap: 14, padding: 12, paddingRight: 14, borderRadius: radius.panel },
  icon: { width: 56, height: 56, borderRadius: 28, alignItems: 'center', justifyContent: 'center' },
})
