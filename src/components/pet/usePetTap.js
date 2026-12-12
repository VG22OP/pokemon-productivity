import { useCallback, useRef, useState } from 'react'
import { Animated } from 'react-native'
import { feedback } from '../../services/feedback'
import { motion } from '../../theme/tokens'
import { comboTap } from '../../logic/pet'
import { tapHops } from '../pokemon/TapBurst'
import { playOnce, HOP } from './usePetDrag'

// Tapping the roaming pet does what tapping it on the Focus screen does (components/pokemon/Habitat.js): its
// type's sound and its cry (feedback.poke), a type-flavoured burst (TapBurst: water sprays droplets with a
// splash ring, fire throws flames...), and the body's own reaction (tapReaction: a shake, a stomp, a fade...),
// with a hop for the types that hop.
//
// Five taps in a row (logic/pet.js comboTap) make it use its special attack instead: onSpecial. Taps while
// `busy` (an attack is playing) are ignored.
//
// Returns what RoamingPet draws: `tapKey` (a new burst each tap, 0 = none yet), `react` (drives tapReaction),
// and `onTap`.
export function usePetTap({ type, id, body, idle, busy, onSpecial }) {
  const [tapKey, setTapKey] = useState(0)
  const react = useRef(new Animated.Value(0)).current
  const combo = useRef(null)

  const onTap = useCallback(() => {
    if (!type || !id || busy) return
    const next = comboTap(combo.current, performance.now())
    combo.current = next.combo
    if (next.special) return onSpecial?.()
    feedback.poke(type, id)
    setTapKey((k) => k + 1)
    react.setValue(0)
    Animated.timing(react, { toValue: 1, duration: 520, easing: motion.ease.out, useNativeDriver: false }).start()
    if (tapHops(type)) playOnce(body.current, HOP, idle)
  }, [type, id, busy, onSpecial, react, body, idle])

  return { tapKey, react, onTap }
}
