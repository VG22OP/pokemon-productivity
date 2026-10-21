import { View } from 'react-native'
import { useTheme } from '../../theme/ThemeContext'
import { AppText } from '../ui/AppText'

// The battle text box from the handheld games, redrawn flat: paper, ink rule, square-ish corners.
export function DialogueBox({ children, style }) {
  const { c } = useTheme()
  return (
    <View
      style={[
        {
          backgroundColor: c.surface,
          borderWidth: 1.5,
          borderColor: c.ink,
          borderRadius: 10,
          paddingHorizontal: 14,
          paddingVertical: 10,
        },
        style,
      ]}
    >
      <AppText role="label" style={{ fontSize: 14, lineHeight: 20 }}>
        {children}
      </AppText>
    </View>
  )
}
