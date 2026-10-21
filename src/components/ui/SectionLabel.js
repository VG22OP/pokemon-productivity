import { View } from 'react-native'
import { AppText } from './AppText'

// Pixel HUD caption above a section, with an optional count on the right.
export function SectionLabel({ children, right }) {
  return (
    <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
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
