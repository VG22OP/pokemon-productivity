import { Text } from 'react-native'
import { useTheme } from '../../theme/ThemeContext'
import { type } from '../../theme/tokens'

const TONES = {
  ink: (c) => c.ink,
  ink2: (c) => c.ink2,
  ink3: (c) => c.ink3,
  onInverse: (c) => c.onInverse,
  danger: (c) => c.danger,
  accent: (c, h) => h.accentInk,
  onAccent: () => '#FFFFFF',
}

// role: a type token. tone: ink emphasis level, or accent / onAccent / onInverse.
// fit: keep to a single line, shrinking slightly instead of wrapping (labels, names, buttons).
export function AppText({ role = 'body', tone = 'ink', fit, style, children, ...rest }) {
  const { c, h } = useTheme()
  const upper = role === 'hud' || role === 'hudLarge'
  return (
    <Text
      style={[type[role], { color: TONES[tone](c, h) }, upper && { textTransform: 'uppercase' }, style]}
      maxFontSizeMultiplier={1.3}
      {...(fit ? { numberOfLines: 1, adjustsFontSizeToFit: true, minimumFontScale: 0.75 } : null)}
      {...rest}
    >
      {children}
    </Text>
  )
}
