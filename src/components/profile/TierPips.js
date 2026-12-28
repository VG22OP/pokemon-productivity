import { View } from 'react-native'
import { useTheme } from '../../theme/ThemeContext'
import { TIER_ORDER } from '../../data/frames'

// How high a tier sits: one bar per rung of the climb, lit up to this one and each a step taller.
export function TierPips({ rank, color }) {
  const { c } = useTheme()
  return (
    <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 3 }} accessible accessibilityLabel={`Tier ${rank} of ${TIER_ORDER.length}`}>
      {TIER_ORDER.map((key, i) => (
        <View key={key} style={{ width: 6, height: 5 + i * 2, borderRadius: 2, backgroundColor: i < rank ? color : c.sunken }} />
      ))}
    </View>
  )
}
