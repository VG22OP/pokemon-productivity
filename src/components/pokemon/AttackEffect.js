import { useEffect, useRef } from 'react'
import { Animated, StyleSheet, View } from 'react-native'
import { motion } from '../../theme/tokens'
import { moveFor } from '../../data/moves'
import { useTheme } from '../../theme/ThemeContext'
import { DialogueBox } from './DialogueBox'
import { KINDS } from './attackKinds'
import { Ring } from './attackParts'

export const ATTACK_MS = 2100 // the whole effect, start to onDone
const BOOST = 1.4

// Played when a focus session completes. The move comes from data/moves.js (the same table that
// supplies its name), and `move.fx.kind` picks the matching effect from attackKinds.js, so the
// label and the animation can't disagree. Fired from `origin` (the Pokémon's mouth) towards `dir`
// (1 right, -1 left), reaching `reach` px; `groundDy` is the drop from the mouth to the ground and
// `lungeDist` how far a lunging Pokémon travels (Habitat moves it). Calls onDone after a fixed time,
// so the Pokémon is always freed even if an effect fails to finish.
// mega: a Mega form hits harder: the whole effect is drawn 1.4x larger with a second shockwave and a flash.
export function AttackEffect({ line, stage, origin, dir = 1, reach, groundDy, lungeDist = 0, mega, onDone }) {
  const { habitatOf } = useTheme()
  const move = moveFor(line.type, stage)
  const c = habitatOf(line.type).fx
  const text = useRef(new Animated.Value(0)).current

  useEffect(() => {
    const label = Animated.sequence([
      Animated.timing(text, { toValue: 1, duration: 220, easing: motion.ease.out, useNativeDriver: true }),
      Animated.timing(text, { toValue: 0, duration: 150, easing: motion.ease.in, delay: 1500, useNativeDriver: true }),
    ])
    label.start()
    const end = setTimeout(onDone, ATTACK_MS)
    return () => {
      label.stop()
      clearTimeout(end)
    }
  }, [text, onDone])

  const render = KINDS[move.fx.kind]
  if (__DEV__ && !render) console.warn(`PokeFocus: ${move.name} asks for the "${move.fx.kind}" effect, which attackKinds.js does not have`)
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      {/* everything is drawn facing right from the origin, then mirrored when facing left */}
      <View style={{ position: 'absolute', left: origin.x, top: origin.y, width: 0, height: 0, transform: [{ scaleX: dir }, { scale: mega ? BOOST : 1 }] }}>
        {mega && <Ring c={c} size={170} delay={150} ms={900} filled />}
        {mega && <Ring c={c} size={230} delay={350} ms={900} />}
        {render?.({ c, reach: mega ? reach / BOOST : reach, groundDy: mega ? groundDy / BOOST : groundDy, lungeDist: mega ? lungeDist / BOOST : lungeDist, originY: origin.y, fx: move.fx, stage: Math.min(stage, 2), type: line.type })}
      </View>

      <Animated.View
        style={{
          position: 'absolute',
          left: 16,
          right: 16,
          bottom: 16,
          opacity: text,
          transform: [{ translateY: text.interpolate({ inputRange: [0, 1], outputRange: [8, 0] }) }],
        }}
      >
        <DialogueBox>
          {line.names[stage]} used {move.name}!
        </DialogueBox>
      </Animated.View>
    </View>
  )
}
