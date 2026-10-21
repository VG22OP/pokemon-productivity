import { View } from 'react-native'
import { Ionicons } from '@expo/vector-icons'
import { AppText } from './AppText'
import { useTheme } from '../../theme/ThemeContext'
import { radius } from '../../theme/tokens'

// Small pill: tinted with a habitat (type) or neutral paper.
export function Chip({ label, icon, type, style }) {
  const { c, h, habitatOf } = useTheme()
  const hab = type ? habitatOf(type) : null
  const tinted = hab ?? null
  return (
    <View
      style={[
        {
          height: 28,
          paddingHorizontal: 10,
          borderRadius: radius.pill,
          flexDirection: 'row',
          alignItems: 'center',
          gap: 5,
          alignSelf: 'flex-start',
          backgroundColor: tinted ? tinted.soft : c.surface,
          borderWidth: tinted ? 0 : 1,
          borderColor: c.line,
        },
        style,
      ]}
    >
      {icon && <Ionicons name={icon} size={14} color={tinted ? tinted.accentInk : h.accent} />}
      <AppText role="label" style={{ color: tinted ? tinted.accentInk : c.ink }}>
        {label}
      </AppText>
    </View>
  )
}

// Pixel HUD caption above a section, e.g. "EVOLUTION".
export function SectionLabel({ children, right }) {
  return (
    <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 4 }}>
      <AppText role="hud" tone="ink3">
        {children}
      </AppText>
      {right ? (
        <AppText role="hud" tone="ink3">
          {right}
        </AppText>
      ) : null}
    </View>
  )
}
