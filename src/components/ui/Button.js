import { View } from 'react-native'
import { Ionicons } from '@expo/vector-icons'
import { PressableScale } from './PressableScale'
import { AppText } from './AppText'
import { useTheme } from '../../theme/ThemeContext'
import { radius } from '../../theme/tokens'

// Full-pill controls. variant: primary (habitat accent) | secondary (paper) | quiet (text only) | danger
export function Button({ title, icon, onPress, variant = 'primary', disabled, size = 'default', containerStyle, feedback = 'tap' }) {
  const { c, h } = useTheme()
  const look = {
    primary: { bg: h.accent, border: 'transparent', text: '#FFFFFF' },
    secondary: { bg: c.surface, border: c.lineStrong, text: c.ink },
    quiet: { bg: 'transparent', border: 'transparent', text: c.ink2 },
    danger: { bg: c.danger, border: 'transparent', text: '#FFFFFF' },
  }[variant]
  const height = size === 'large' ? 56 : 46

  return (
    <PressableScale onPress={onPress} disabled={disabled} label={title} containerStyle={containerStyle} feedback={feedback}>
      <View
        style={{
          height,
          paddingHorizontal: size === 'large' ? 24 : 18,
          borderRadius: radius.pill,
          backgroundColor: look.bg,
          borderWidth: 1,
          borderColor: look.border,
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'center',
          gap: 8,
        }}
      >
        {icon && <Ionicons name={icon} size={size === 'large' ? 20 : 18} color={look.text} />}
        <AppText role="bodyStrong" fit style={{ color: look.text, fontSize: size === 'large' ? 16 : 15, flexShrink: 1 }}>
          {title}
        </AppText>
      </View>
    </PressableScale>
  )
}

// Circular icon-only control (48px), e.g. reset next to the main action.
export function IconButton({ icon, label, onPress, disabled }) {
  const { c } = useTheme()
  return (
    <PressableScale onPress={onPress} disabled={disabled} label={label}>
      <View
        style={{
          width: 56,
          height: 56,
          borderRadius: radius.pill,
          backgroundColor: c.surface,
          borderWidth: 1,
          borderColor: c.lineStrong,
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <Ionicons name={icon} size={20} color={c.ink} />
      </View>
    </PressableScale>
  )
}
