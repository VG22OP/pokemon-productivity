import Svg, { Circle, G, Path, Polygon } from 'react-native-svg'
import { View } from 'react-native'
import { useTheme } from '../../theme/ThemeContext'

// A league shield: flat shapes, one colour family per league, and an emblem that grows with the tier
// (1 chevron, 2, 3 + star, wings, a gem, a crown). Locked shields are the same shape in neutral grey.
const SHIELD = 'M50 4L92 18V58C92 86 72 106 50 116C28 106 8 86 8 58V18Z'
const INNER = 'M50 13L83 24V57C83 80 67 96 50 105C33 96 17 80 17 57V24Z'

const mix = (hex, to, k) => {
  const n = (h, i) => parseInt(h.slice(1 + i * 2, 3 + i * 2), 16)
  const ch = [0, 1, 2].map((i) => Math.round(n(hex, i) + (n(to, i) - n(hex, i)) * k))
  return `#${ch.map((v) => v.toString(16).padStart(2, '0')).join('')}`
}

const chevron = (y, color, w = 5) => <Path key={y} d={`M28 ${y}L50 ${y + 14}L72 ${y}`} fill="none" stroke={color} strokeWidth={w} strokeLinecap="round" strokeLinejoin="round" />
const star = (cx, cy, r, color) => {
  const pts = Array.from({ length: 10 }, (_, i) => {
    const a = (Math.PI / 5) * i - Math.PI / 2
    const rr = i % 2 ? r * 0.45 : r
    return `${cx + Math.cos(a) * rr},${cy + Math.sin(a) * rr}`
  }).join(' ')
  return <Polygon key={`star-${cx}-${cy}`} points={pts} fill={color} />
}

function emblem(key, light, mid) {
  switch (key) {
    case 'bronze':
      return chevron(46, light)
    case 'silver':
      return [chevron(38, light), chevron(56, light)]
    case 'gold':
      return [star(50, 34, 11, light), chevron(52, light), chevron(68, light)]
    case 'platinum':
      return [
        <Path key="w1" d="M50 38C40 30 28 30 18 36C26 38 30 44 32 52C38 46 44 44 50 46Z" fill={light} />,
        <Path key="w2" d="M50 38C60 30 72 30 82 36C74 38 70 44 68 52C62 46 56 44 50 46Z" fill={light} />,
        <Circle key="c" cx={50} cy={62} r={7} fill={light} />,
      ]
    case 'diamond':
      return [<Polygon key="d" points="50,30 70,52 50,84 30,52" fill={light} />, <Polygon key="e" points="50,30 60,52 50,84 40,52" fill="#FFFFFF" opacity={0.35} />, <Path key="f" d="M30 52H70" stroke="#FFFFFF" strokeWidth={2} opacity={0.5} />]
    case 'grandmaster':
      return [
        <Path key="cr" d="M26 46L32 28L42 40L50 24L58 40L68 28L74 46Z" fill={light} />,
        <Path key="b" d="M26 52H74V57H26Z" fill={light} />,
        star(36, 74, 7, light),
        star(50, 80, 8, light),
        star(64, 74, 7, light),
      ]
    case 'champion':
      return [
        <Path key="l" d="M30 84C20 70 20 52 30 38C28 52 32 64 42 74Z" fill={light} />,
        <Path key="r" d="M70 84C80 70 80 52 70 38C72 52 68 64 58 74Z" fill={light} />,
        star(50, 58, 15, light),
        <Circle key="c" cx={50} cy={58} r={5} fill={mid} />,
      ]
    case 'legend':
      return [
        ...Array.from({ length: 8 }, (_, i) => {
          const a = (Math.PI / 4) * i
          return <Path key={`r${i}`} d={`M${50 + Math.cos(a) * 14} ${58 + Math.sin(a) * 14}L${50 + Math.cos(a) * 28} ${58 + Math.sin(a) * 28}`} stroke={light} strokeWidth={4} strokeLinecap="round" />
        }),
        <Circle key="o" cx={50} cy={58} r={11} fill={light} />,
        <Circle key="i" cx={50} cy={58} r={5} fill={mid} />,
      ]
    default: // master
      return [
        <Path key="cr" d="M26 52L32 32L42 44L50 28L58 44L68 32L74 52Z" fill={light} />,
        <Path key="b" d="M26 58H74V64H26Z" fill={light} />,
        star(50, 80, 9, light),
      ]
  }
}

// The shield's drawing in its 100×120 box, without its own <Svg>: ShieldEmblem frames it, and the league-up
// moment draws it again inside clip paths to break it into shards (components/pokemon/LeagueUpOverlay.js).
export function ShieldArt({ league, locked = false, clipPath }) {
  const { c } = useTheme()
  const base = locked ? c.sunken : league.color
  const dark = locked ? mix(c.sunken, '#000000', 0.25) : mix(base, '#000000', 0.38)
  const mid = locked ? c.sunken : mix(base, '#000000', 0.12)
  const light = locked ? c.ink3 : mix(base, '#FFFFFF', 0.72)
  return (
    <G clipPath={clipPath}>
      <Path d={SHIELD} fill={dark} />
      <Path d={INNER} fill={mid} />
      {/* a lit half gives the flat shape some body without a gradient */}
      {!locked && <Path d="M50 13L17 24V57C17 80 33 96 50 105Z" fill="#FFFFFF" opacity={0.1} />}
      <Path d={INNER} fill="none" stroke={locked ? c.lineStrong : mix(base, '#FFFFFF', 0.35)} strokeWidth={1.6} opacity={locked ? 1 : 0.7} />
      {emblem(league.key, light, mid)}
    </G>
  )
}

export function ShieldEmblem({ league, width = 96, locked = false }) {
  return (
    <View style={{ width, height: width * 1.2 }} accessibilityLabel={`${league.name} shield${locked ? ', not earned yet' : ''}`}>
      <Svg width={width} height={width * 1.2} viewBox="0 0 100 120">
        <ShieldArt league={league} locked={locked} />
      </Svg>
    </View>
  )
}
