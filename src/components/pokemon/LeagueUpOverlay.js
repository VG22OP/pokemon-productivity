import { useEffect, useRef, useState } from 'react'
import { Animated, StyleSheet, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { finishMoment } from '../../store/ui'
import { useReducedMotion } from '../../hooks/useReducedMotion'
import { feedback } from '../../services/feedback'
import { LEAGUES } from '../../data/leagues'
import { formatMinutes } from '../../data/analytics'
import { motion } from '../../theme/tokens'
import { Button } from '../ui/Button'
import { ShieldEmblem } from '../ui/ShieldEmblem'
import { Sparkles } from '../ui/Sparkles'
import { OverlayTitle } from './OverlayTitle'
import { Burst, Cracks, LightRays, ShieldShards } from './leagueParts'
import { styles } from './EvolutionOverlay'

const OLD_W = 128
const NEW_W = 156
// Five beats, each on its own clock (ms after the moment opens):
const CRACKS_AT = [700, 820, 940] // tension: the old shield shakes and cracks, a tick of haptics per crack
const SHATTER_AT = 1080 // it breaks: shards fly, flash and shockwave, the break sound
const EMERGE_AT = 1250 // the new shield bursts out with rays and sparkles, the promotion sound
const WORDS_AT = 1700
const BUTTON_AT = 2100

const leagueOf = (key) => LEAGUES.find((l) => l.key === key) ?? LEAGUES[0]

// A weekly league promotion (queued by store/game.js finishTimer). The old shield rises, strains and cracks,
// then shatters into pieces of itself, and the new league's shield bursts out of the light. Reduced motion:
// a plain crossfade, with the same sounds.
export function LeagueUpOverlay({ from, to, minutes }) {
  const insets = useSafeAreaInsets()
  const reduced = useReducedMotion()
  const oldLeague = leagueOf(from)
  const newLeague = leagueOf(to)
  const [phase, setPhase] = useState('rise') // rise · shatter · emerged
  const [cracks, setCracks] = useState(0)
  const [words, setWords] = useState(false)
  const [ready, setReady] = useState(false) // the button takes taps only once it is there
  const enter = useRef(new Animated.Value(0)).current
  const rise = useRef(new Animated.Value(0)).current
  const shake = useRef(new Animated.Value(0)).current
  const emerge = useRef(new Animated.Value(0)).current
  const button = useRef(new Animated.Value(0)).current

  useEffect(() => {
    Animated.timing(enter, { toValue: 1, duration: 250, easing: motion.ease.out, useNativeDriver: true }).start()
    Animated.timing(rise, { toValue: 1, duration: 420, delay: 120, easing: motion.ease.spring, useNativeDriver: true }).start()
    const timers = []
    const at = (ms, fn) => timers.push(setTimeout(fn, ms))
    if (reduced) {
      at(700, () => {
        feedback.leagueBreak()
        setPhase('emerged')
        Animated.timing(emerge, { toValue: 1, duration: 400, easing: motion.ease.inOut, useNativeDriver: true }).start()
      })
      at(900, () => feedback.leagueUp())
    } else {
      at(650, () =>
        Animated.sequence([3, -3, 4, -4, 3, -2, 0].map((deg) => Animated.timing(shake, { toValue: deg, duration: 55, useNativeDriver: true }))).start(),
      )
      CRACKS_AT.forEach((ms, i) =>
        at(ms, () => {
          setCracks(i + 1)
          feedback.tap()
        }),
      )
      at(SHATTER_AT, () => {
        setPhase('shatter')
        feedback.leagueBreak()
      })
      at(EMERGE_AT, () => {
        setPhase('emerged')
        feedback.leagueUp()
        Animated.sequence([
          Animated.timing(emerge, { toValue: 1.12, duration: 320, easing: motion.ease.out, useNativeDriver: true }),
          Animated.timing(emerge, { toValue: 1, duration: 260, easing: motion.ease.spring, useNativeDriver: true }),
        ]).start()
      })
    }
    at(reduced ? 1000 : WORDS_AT, () => setWords(true))
    at(reduced ? 1300 : BUTTON_AT, () => {
      setReady(true)
      Animated.timing(button, { toValue: 1, duration: 240, easing: motion.ease.out, useNativeDriver: true }).start()
    })
    return () => timers.forEach(clearTimeout)
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  const showOld = phase === 'rise' || (reduced && phase === 'emerged')
  return (
    <Animated.View style={[StyleSheet.absoluteFill, styles.root, { opacity: enter, paddingBottom: insets.bottom + 24 }]} accessibilityViewIsModal>
      <View style={styles.stage}>
        {phase === 'emerged' && <LightRays color={newLeague.color} size={340} reduced={reduced} />}
        {showOld && (
          <Animated.View
            style={{
              position: 'absolute',
              opacity: reduced ? emerge.interpolate({ inputRange: [0, 1], outputRange: [1, 0] }) : rise,
              transform: [
                { translateY: rise.interpolate({ inputRange: [0, 1], outputRange: [30, 0] }) },
                { scale: rise.interpolate({ inputRange: [0, 1], outputRange: [0.85, 1] }) },
                { rotate: shake.interpolate({ inputRange: [-4, 4], outputRange: ['-4deg', '4deg'] }) },
              ],
            }}
          >
            <ShieldEmblem league={oldLeague} width={OLD_W} />
            <Cracks width={OLD_W} step={cracks} />
          </Animated.View>
        )}
        {phase !== 'rise' && !reduced && (
          <View style={{ position: 'absolute' }}>
            <ShieldShards league={oldLeague} width={OLD_W} />
          </View>
        )}
        {phase !== 'rise' && !reduced && <Burst size={140} />}
        {phase === 'emerged' && (
          <Animated.View style={{ opacity: reduced ? emerge : emerge.interpolate({ inputRange: [0, 0.3, 1.12], outputRange: [0, 1, 1] }), transform: [{ scale: reduced ? 1 : emerge.interpolate({ inputRange: [0, 1, 1.12], outputRange: [0.2, 1, 1.12] }) }] }}>
            {!reduced && <Sparkles count={18} radius={130} color={newLeague.color} />}
            {!reduced && <Sparkles count={10} radius={104} color="#FFFFFF" mode="twinkle" />}
            <ShieldEmblem league={newLeague} width={NEW_W} />
          </Animated.View>
        )}
      </View>

      <View style={styles.bottom}>
        {words ? (
          <OverlayTitle
            kicker="League up"
            title={`${newLeague.name} League`}
            caption={`${oldLeague.name} → ${newLeague.name} · ${formatMinutes(minutes)} this week`}
            chipColor={newLeague.color}
            chipText="#13161C"
          />
        ) : (
          <View style={{ height: 112 }} />
        )}
        <Animated.View pointerEvents={ready ? 'auto' : 'none'} style={{ height: 56, opacity: button, transform: [{ translateY: button.interpolate({ inputRange: [0, 1], outputRange: [8, 0] }) }] }}>
          <Button title="Continue" size="large" onPress={finishMoment} />
        </Animated.View>
      </View>
    </Animated.View>
  )
}
