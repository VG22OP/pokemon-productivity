import Svg, { Circle, Path, Rect } from 'react-native-svg'

// The PokeFocus mark (same geometry as assets/icon.png): a stopwatch that is also a Poké Ball.
// Drawn on a 1024 grid so it stays crisp at any size.
const EMBER = '#F05A3C'
const CX = 512
const CY = 548
const R = 286
const W = 60
const pt = (deg) => [CX + R * Math.cos((deg * Math.PI) / 180), CY + R * Math.sin((deg * Math.PI) / 180)]
const [X0, Y0] = pt(-90)
const [X1, Y1] = pt(28)
const INNER = R - W / 2

export function Logo({ size = 48, ring = '#F5F6F7', button = '#13161C', accent = EMBER }) {
  return (
    <Svg width={size} height={size} viewBox="110 130 804 740" accessibilityLabel="PokeFocus">
      <Rect x={CX - 44} y={CY - R - W / 2 - 92} width={88} height={54} rx={18} fill={ring} />
      <Rect x={CX - 18} y={CY - R - W / 2 - 44} width={36} height={52} fill={ring} />
      <Circle cx={CX} cy={CY} r={R} fill="none" stroke={ring} strokeWidth={W} />
      <Path d={`M ${X0} ${Y0} A ${R} ${R} 0 0 1 ${X1} ${Y1}`} fill="none" stroke={accent} strokeWidth={W} strokeLinecap="round" />
      <Rect x={CX - INNER} y={CY - 22} width={INNER * 2} height={44} fill={ring} />
      <Circle cx={CX} cy={CY} r={92} fill={button} stroke={ring} strokeWidth={44} />
      <Circle cx={CX} cy={CY} r={30} fill={accent} />
    </Svg>
  )
}
