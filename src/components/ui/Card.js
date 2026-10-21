import { StyleSheet, View } from 'react-native'
import { useTheme } from '../../theme/ThemeContext'
import { radius as r } from '../../theme/tokens'

// Paper card on the cool background. The two shadow layers sit on nested views because
// React Native allows only one shadow per view. Cards own padding; parents own gaps.
export function Card({ children, style, padding = 16, radius = r.panel, raised = true }) {
  const { c, shadow } = useTheme()
  const face = {
    borderRadius: radius,
    backgroundColor: c.surface,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: c.line,
    padding,
  }
  if (!raised) return <View style={[face, style]}>{children}</View>
  const [tight, ambient] = shadow.card
  return (
    <View style={[{ borderRadius: radius, backgroundColor: c.surface }, ambient, style]}>
      <View style={[face, tight]}>{children}</View>
    </View>
  )
}
