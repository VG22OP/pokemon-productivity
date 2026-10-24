import Svg, { Circle, Path, Rect } from 'react-native-svg'

// The classic red Pokédex: a red body, the big blue lens with a white ring and glint, and the three
// little lights (red, yellow, green) above a dark screen strip. Flat colours, no outline gradient.
export function PokedexLogo({ size = 44 }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 48 48" accessibilityLabel="Pokédex">
      <Rect x={5} y={4} width={38} height={40} rx={7} fill="#D9433F" />
      <Path d="M5 14H43V11C43 7 40 4 36 4H12C8 4 5 7 5 11Z" fill="#B5302D" />
      <Circle cx={17} cy={19} r={9.5} fill="#F4F6F8" />
      <Circle cx={17} cy={19} r={7} fill="#2F7BE5" />
      <Circle cx={14.5} cy={16.5} r={2.2} fill="#FFFFFF" opacity={0.85} />
      <Circle cx={29} cy={10} r={1.7} fill="#FF8A80" />
      <Circle cx={34} cy={10} r={1.7} fill="#FFD24D" />
      <Circle cx={39} cy={10} r={1.7} fill="#5CD684" />
      <Rect x={9} y={32} width={30} height={7} rx={2} fill="#1B2A2E" />
      <Rect x={11} y={34} width={12} height={3} rx={1} fill="#59E0A0" />
      <Rect x={27} y={20} width={12} height={3} rx={1.5} fill="#9C2623" />
      <Rect x={27} y={25} width={12} height={3} rx={1.5} fill="#9C2623" />
    </Svg>
  )
}