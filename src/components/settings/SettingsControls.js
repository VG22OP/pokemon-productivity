import { StyleSheet, Switch, View } from 'react-native'
import { Ionicons } from '@expo/vector-icons'
import { useTheme } from '../../theme/ThemeContext'
import { feedback } from '../../services/feedback'
import { AppText } from '../ui/AppText'
import { PressableScale } from '../ui/PressableScale'

// The building blocks of the Settings page (screens/SettingsScreen.js and its sections).

// Raised surfaces: a faint light wash with a light rim and a thick dark ledge underneath, so every card and
// control reads like a physical key standing off the dark page. (No blur or gradients: they are costly.)
export const GLASS = { fill: 'rgba(255, 255, 255, 0.07)', edge: 'rgba(255, 255, 255, 0.12)', ledge: 'rgba(0, 0, 0, 0.55)', tile: 'rgba(255, 255, 255, 0.1)' }

// One setting = one card, so consecutive settings sit apart with a clear gap.
export function Card({ children, onPress, label }) {
  const body = <View style={styles.card}>{children}</View>
  return onPress ? (
    <PressableScale onPress={onPress} label={label} scaleTo={0.98}>
      {body}
    </PressableScale>
  ) : (
    body
  )
}

// Icon tile + label + optional detail, with a control on the right.
export function Row({ icon, tint, title, detail, right }) {
  const { c } = useTheme()
  return (
    <View style={styles.row}>
      <View style={[styles.icon, tint ? { backgroundColor: tint, borderColor: 'transparent' } : null]}>
        <Ionicons name={icon} size={18} color={tint ? '#FFFFFF' : c.ink} />
      </View>
      <View style={{ flex: 1, gap: 2 }}>
        <AppText role="bodyStrong" fit>
          {title}
        </AppText>
        {detail ? (
          <AppText role="caption" tone="ink2">
            {detail}
          </AppText>
        ) : null}
      </View>
      {right}
    </View>
  )
}

export function Toggle({ value, onChange, label, off }) {
  const { c, h } = useTheme()
  return (
    <Switch
      value={value}
      disabled={off}
      onValueChange={(on) => {
        feedback.tap()
        onChange(on)
      }}
      trackColor={{ true: h.accent, false: c.sunken }}
      thumbColor="#FFFFFF"
      ios_backgroundColor={c.sunken}
      accessibilityLabel={label}
    />
  )
}

// − 4 +: a small glass stepper for a whole number between min and max.
// format: how the number is shown (e.g. a percentage)
export function Stepper({ value, min, max, onChange, label, off, format = String }) {
  const { c } = useTheme()
  const step = (by) => () => {
    const next = Math.min(max, Math.max(min, value + by))
    if (next !== value) {
      feedback.tap()
      onChange(next)
    }
  }
  const btn = (icon, by, disabled, name) => (
    <PressableScale onPress={step(by)} disabled={disabled || off} label={name} feedback={null}>
      <View style={[styles.stepBtn, { opacity: disabled ? 0.35 : 1 }]}>
        <Ionicons name={icon} size={18} color={c.ink} />
      </View>
    </PressableScale>
  )
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, opacity: off ? 0.4 : 1 }} accessibilityLabel={`${label}: ${format(value)}`} accessibilityState={{ disabled: !!off }}>
      {btn('remove', -1, value <= min, `Lower ${label}`)}
      <AppText role="bodyStrong" fit style={{ minWidth: 44, textAlign: 'center', fontVariant: ['tabular-nums'] }}>
        {format(value)}
      </AppText>
      {btn('add', 1, value >= max, `Raise ${label}`)}
    </View>
  )
}

const styles = StyleSheet.create({
  card: { borderRadius: 22, backgroundColor: GLASS.fill, borderWidth: 1, borderColor: GLASS.edge, borderBottomWidth: 5, borderBottomColor: GLASS.ledge, paddingHorizontal: 16, shadowColor: '#000', shadowOpacity: 0.35, shadowRadius: 6, shadowOffset: { width: 0, height: 4 }, elevation: 3 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 68, paddingVertical: 14 },
  icon: { width: 36, height: 36, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: GLASS.tile, borderWidth: 1, borderColor: GLASS.edge, borderBottomWidth: 3, borderBottomColor: GLASS.ledge },
  stepBtn: { width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center', backgroundColor: GLASS.tile, borderWidth: 1, borderColor: GLASS.edge, borderBottomWidth: 3, borderBottomColor: GLASS.ledge },
})
