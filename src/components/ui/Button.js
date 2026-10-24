import { ActivityIndicator, View } from 'react-native'
import { Ionicons } from '@expo/vector-icons'
import { PressableScale } from './PressableScale'
import { AppText } from './AppText'
import { useTheme } from '../../theme/ThemeContext'
import { radius } from '../../theme/tokens'

// Full-pill controls (shape="rounded": a rectangle with smooth corners). variant: primary (habitat accent) | secondary (paper) | quiet (text only) | danger
// loading: shows a spinner in place of the icon and blocks presses (label stays, so width doesn't jump).
export function Button({ title, icon, onPress, variant = 'primary', disabled, loading, size = 'default', shape = 'pill', containerStyle, feedback = 'tap' }) {
  const { c, h } = useTheme()
  const look = {
    primary: { bg: h.accent, border: 'transparent', text: '#FFFFFF' },
    secondary: { bg: c.surface, border: c.lineStrong, text: c.ink },
    quiet: { bg: 'transparent', border: 'transparent', text: c.ink2 },
    danger: { bg: c.danger, border: 'transparent', text: '#FFFFFF' },
  }[variant]
  const height = size === 'large' ? 56 : 46

  return (
    <PressableScale
      onPress={loading ? undefined : onPress}
      disabled={disabled}
      label={title}
      containerStyle={containerStyle}
      feedback={loading ? null : feedback}
      accessibilityState={{ disabled: !!disabled, busy: !!loading }}
    >
      <View
        style={{
          height,
          paddingHorizontal: size === 'large' ? 24 : 18,
          borderRadius: shape === 'rounded' ? 18 : radius.pill,
          backgroundColor: look.bg,
          borderWidth: 1,
          borderColor: look.border,
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'center',
          gap: 8,
        }}
      >
        {loading ? <ActivityIndicator size="small" color={look.text} /> : icon && <Ionicons name={icon} size={size === 'large' ? 20 : 18} color={look.text} />}
        <AppText role="bodyStrong" fit style={{ color: look.text, fontSize: size === 'large' ? 16 : 15, flexShrink: 1 }}>
          {title}
        </AppText>
      </View>
    </PressableScale>
  )
}
