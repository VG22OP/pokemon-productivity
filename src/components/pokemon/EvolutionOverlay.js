import { useEffect, useRef, useState } from 'react'
import { Animated, StyleSheet, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { finishMoment } from '../../store/ui'
import { useDerived } from '../../store/game'
import { useTheme } from '../../theme/ThemeContext'
import { motion } from '../../theme/tokens'
import { isMegaForm, formKind, FORM_KINDS } from '../../data/pokemon'
import { playSfx, stopSfx, playCry } from '../../services/audio'
import { feedback } from '../../services/feedback'
import { Button } from '../ui/Button'
import { Sparkles } from '../ui/Sparkles'
import { PokemonSprite } from './PokemonSprite'
import { OverlayTitle } from './OverlayTitle'

const EVOLVE_MS = 3400
export const NIGHT = '#0E1013'

// Phase 1 (3.4s): silhouettes of both forms alternate, accelerating, over a pulsing disc,
// with sparkles glinting and the rising evolution tone.
// Phase 2: the new form lands in colour, a sparkle burst, a fanfare, and its first cry.
export function EvolutionOverlay({ from, to }) {
  const insets = useSafeAreaInsets()
  const { line } = useDerived()
  const { habitatOf } = useTheme()
  const h = habitatOf(line.type)
  // reaching the special final form: named for its kind (Mega Evolved, Bond Evolved)
  const special = isMegaForm(line, to) ? formKind(line) : null
  const [done, setDone] = useState(false)
  const [showNew, setShowNew] = useState(false)
  const fade = useRef(new Animated.Value(0)).current
  const pulse = useRef(new Animated.Value(0)).current
  const reveal = useRef(new Animated.Value(0)).current

  useEffect(() => {
    playSfx('evolving')
    Animated.timing(fade, { toValue: 1, duration: 300, easing: motion.ease.out, useNativeDriver: true }).start()
    const breathe = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, { toValue: 1, duration: 450, easing: motion.ease.inOut, useNativeDriver: true }),
        Animated.timing(pulse, { toValue: 0, duration: 450, easing: motion.ease.inOut, useNativeDriver: true }),
      ]),
    )
    breathe.start()

    let delay = 360 // swaps speed up to 90ms
    let swap
    const tick = () => {
      setShowNew((v) => !v)
      delay = Math.max(90, delay * 0.86)
      swap = setTimeout(tick, delay)
    }
    swap = setTimeout(tick, delay)

    let cry
    const end = setTimeout(() => {
      clearTimeout(swap)
      breathe.stop()
      stopSfx('evolving')
      setShowNew(true)
      setDone(true)
      feedback.evolved()
      cry = setTimeout(() => playCry(line.ids[to]), 1100)
      Animated.timing(reveal, { toValue: 1, duration: 420, easing: motion.ease.spring, useNativeDriver: true }).start()
    }, EVOLVE_MS)

    return () => {
      clearTimeout(swap)
      clearTimeout(end)
      clearTimeout(cry)
      breathe.stop()
      stopSfx('evolving')
    }
  }, [fade, pulse, reveal, line, to])

  return (
    <Animated.View style={[StyleSheet.absoluteFill, styles.root, { opacity: fade, paddingBottom: insets.bottom + 24 }]}>
      <View style={styles.stage}>
        <Animated.View
          style={[
            styles.disc,
            {
              backgroundColor: done ? h.disc : 'rgba(255, 255, 255, 0.08)',
              transform: [
                { scale: done ? reveal.interpolate({ inputRange: [0, 1], outputRange: [0.8, 1] }) : pulse.interpolate({ inputRange: [0, 1], outputRange: [0.92, 1.06] }) },
              ],
            },
          ]}
        />
        {!done && <Sparkles mode="twinkle" count={8} radius={150} color="rgba(255,255,255,0.9)" />}
        {done && <Sparkles count={18} radius={140} color={h.accent} />}
        {done && <Sparkles count={10} radius={110} color="#FFFFFF" playKey={1} />}
        {/* Bond Evolution: a wider third ring, like the water swirling up around Ash-Greninja */}
        {done && special === FORM_KINDS.bond && <Sparkles count={16} radius={190} color={h.accent} playKey={2} />}
        <Animated.View style={done ? { transform: [{ scale: reveal.interpolate({ inputRange: [0, 1], outputRange: [0.75, 1] }) }] } : null}>
          <PokemonSprite id={line.ids[showNew ? to : from]} fit={220} maxScale={2.6} grow centered tint={done ? undefined : '#FFFFFF'} />
        </Animated.View>
      </View>

      <View style={styles.bottom}>
        {done ? (
          <OverlayTitle
            key="done"
            kicker={special ? special.past : 'Evolved'}
            title={line.names[to]}
            caption={`${line.names[from]} ${special ? special.past : 'evolved'} into ${line.names[to]}`}
            chipColor={h.accent}
            chipText="#FFFFFF"
          />
        ) : (
          <OverlayTitle key="evolving" kicker="What?" title={`${line.names[from]} is evolving`} caption="Don’t look away…" />
        )}
        <View style={{ height: 56 }}>{done && <Button title="Continue" size="large" onPress={finishMoment} />}</View>
      </View>
    </Animated.View>
  )
}

export const styles = StyleSheet.create({
  root: { zIndex: 50, backgroundColor: NIGHT, justifyContent: 'space-between', paddingHorizontal: 20 },
  stage: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  disc: { position: 'absolute', width: 260, height: 260, borderRadius: 130 },
  bottom: { gap: 20 },
})
