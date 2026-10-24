import { Animated, View } from 'react-native'
import Svg, { Circle, Path, Polygon } from 'react-native-svg'
import { motion } from '../../theme/tokens'
import { t, useValues, useOnce, Ring } from './attackParts'

// Lunge moves: the Pokémon charges (Habitat moves it) and one of these marks lands in front of it.

// ---- lunge: the Pokémon charges (Habitat moves it) and a mark lands in front of it ----
const MARKS = {
  slash: ([o, m, k]) => (
    <>
      {['M10 6Q30 18 48 50', 'M22 2Q40 14 56 44', 'M2 16Q20 28 36 56'].map((d, i) => (
        <Path key={d} d={d} fill="none" stroke={i === 1 ? k : o} strokeWidth={i === 1 ? 4 : 5.5} strokeLinecap="round" />
      ))}
    </>
  ),
  claw: ([o, m, k]) => (
    <>
      {[8, 24, 40].map((x, i) => (
        <Path key={x} d={`M${x} 4L${x + 16} 54`} stroke={i === 1 ? k : o} strokeWidth={i === 1 ? 4 : 5.5} strokeLinecap="round" />
      ))}
    </>
  ),
  fist: ([o, m, k]) => (
    <>
      <Circle cx={28} cy={28} r={17} fill={o} />
      <Circle cx={28} cy={28} r={11} fill={m} />
      <Circle cx={28} cy={28} r={5} fill={k} />
      {[0, 1, 2, 3, 4, 5].map((i) => (
        <Path key={i} d={`M${28 + Math.cos((i / 6) * Math.PI * 2) * 21} ${28 + Math.sin((i / 6) * Math.PI * 2) * 21}L${28 + Math.cos((i / 6) * Math.PI * 2) * 27} ${28 + Math.sin((i / 6) * Math.PI * 2) * 27}`} stroke={o} strokeWidth={3.5} strokeLinecap="round" />
      ))}
    </>
  ),
  bite: ([o, m, k]) => (
    <>
      <Polygon points="6,6 14,28 22,6 30,28 38,6 46,28 50,6 50,2 6,2" fill={k} stroke={o} strokeWidth={2} strokeLinejoin="round" />
      <Polygon points="6,50 14,28 22,50 30,28 38,50 46,28 50,50 50,54 6,54" fill={k} stroke={o} strokeWidth={2} strokeLinejoin="round" />
    </>
  ),
  tail: ([o, m, k]) => (
    <>
      <Path d="M6 50Q42 46 50 6" fill="none" stroke={o} strokeWidth={9} strokeLinecap="round" />
      <Path d="M8 48Q40 44 48 8" fill="none" stroke={k} strokeWidth={3} strokeLinecap="round" />
    </>
  ),
  star: ([o, m, k]) => (
    <>
      <Polygon points="28,2 33,20 52,14 38,28 52,42 33,36 28,54 23,36 4,42 18,28 4,14 23,20" fill={o} />
      <Circle cx={28} cy={28} r={8} fill={m} />
      <Circle cx={28} cy={28} r={3.5} fill={k} />
    </>
  ),
}

export function LungeMark({ c, fx, lungeDist }) {
  const v = useValues(1)[0]
  useOnce(() => {
    const a = t(v, 1, 700, motion.ease.out, 200)
    a.start()
    return () => a.stop()
  })
  const draw = MARKS[fx.mark] ?? MARKS.star
  const size = fx.mark === 'bite' ? 64 : 60
  return (
    <View style={{ position: 'absolute', left: lungeDist + 26, top: 0 }}>
      <Ring c={c} size={96} delay={200} ms={560} />
      <Animated.View
        style={{
          position: 'absolute',
          left: -size / 2,
          top: -size / 2,
          opacity: v.interpolate({ inputRange: [0, 0.08, 0.6, 1], outputRange: [0, 1, 1, 0] }),
          transform: [
            { scale: v.interpolate({ inputRange: [0, 0.18, 0.35, 1], outputRange: [0.3, 1.25, 1, 1.05] }) },
            { rotate: v.interpolate({ inputRange: [0, 0.2, 1], outputRange: ['-14deg', '4deg', '0deg'] }) },
            // a bite snaps shut
            ...(fx.mark === 'bite' ? [{ scaleY: v.interpolate({ inputRange: [0, 0.2, 0.32, 1], outputRange: [1.4, 1.4, 0.7, 0.8] }) }] : []),
          ],
        }}
      >
        <Svg width={size} height={size} viewBox="0 0 56 56">
          {draw(c)}
        </Svg>
      </Animated.View>
    </View>
  )
}
