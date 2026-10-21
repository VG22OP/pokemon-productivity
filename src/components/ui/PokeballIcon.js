import Svg, { Circle, Line } from 'react-native-svg'

// Stroke icon matching the Ionicons weight, since no library glyph exists for it.
export function PokeballIcon({ size = 24, color }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={1.8} strokeLinecap="round">
      <Circle cx="12" cy="12" r="9" />
      <Line x1="3" y1="12" x2="8.5" y2="12" />
      <Line x1="15.5" y1="12" x2="21" y2="12" />
      <Circle cx="12" cy="12" r="3.2" />
    </Svg>
  )
}
