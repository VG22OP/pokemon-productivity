import { useEffect, useRef } from 'react'
import { Animated, StyleSheet, View } from 'react-native'
import { useTheme } from '../../theme/ThemeContext'
import { motion } from '../../theme/tokens'
import { useReducedMotion } from '../../hooks/useReducedMotion'
import { useServerNow } from '../../hooks/useFriendsLive'
import { liveView } from '../../logic/friendLive'
import { AppText } from '../ui/AppText'
import { LiveDot } from '../friends/LiveDot'
import { PokemonSprite } from '../pokemon/PokemonSprite'

// A friend's session, live, on the friends board: "Training 12:04" with their partner hopping beside it, or
// "On a break 3:20" with the partner asleep. Counts down every second from the end time the server sent, and
// disappears by itself when the session ends. `live`: { mode, endsAt } (logic/friendLive.js), null for nothing.
// The board row's own label reads it to screen readers (liveLabel), so the pill itself is decorative to them.
export function FriendLiveBadge({ live, partnerSpecies }) {
  if (!live) return null
  return <Ticking live={live} partnerSpecies={partnerSpecies} />
}

function Ticking({ live, partnerSpecies }) {
  const view = liveView(live, useServerNow())
  if (!view) return null
  // a new kind (training -> break) plays the entrance again
  return <Pill key={view.kind} view={view} partnerSpecies={partnerSpecies} />
}

// Entrance in three parts on their own timings: the pill fades and settles (240 ms), the partner pops in a
// beat later (220 ms spring), the clock fades in last (200 ms). After that the dot breathes and, while training,
// the partner hops on a 1.1 s beat, so the pieces never move in step. The clock itself changes without animation:
// it updates every second.
function Pill({ view, partnerSpecies }) {
  const { c, h } = useTheme()
  const reduced = useReducedMotion()
  const training = view.kind === 'training'
  const pill = useRef(new Animated.Value(reduced ? 1 : 0)).current
  const pop = useRef(new Animated.Value(reduced ? 1 : 0)).current
  const clock = useRef(new Animated.Value(reduced ? 1 : 0)).current
  const hop = useRef(new Animated.Value(0)).current

  useEffect(() => {
    if (reduced) return
    Animated.parallel([
      Animated.timing(pill, { toValue: 1, duration: 240, easing: motion.ease.out, useNativeDriver: true }),
      Animated.sequence([Animated.delay(80), Animated.timing(pop, { toValue: 1, duration: 220, easing: motion.ease.spring, useNativeDriver: true })]),
      Animated.sequence([Animated.delay(140), Animated.timing(clock, { toValue: 1, duration: 200, easing: motion.ease.out, useNativeDriver: true })]),
    ]).start()
    if (!training) return
    const hopping = Animated.loop(
      Animated.sequence([
        Animated.timing(hop, { toValue: 1, duration: 260, easing: motion.ease.out, useNativeDriver: true }),
        Animated.timing(hop, { toValue: 0, duration: 340, easing: motion.ease.in, useNativeDriver: true }),
        Animated.delay(500),
      ]),
    )
    hopping.start()
    return () => hopping.stop()
  }, [reduced, training, pill, pop, clock, hop])

  const ink = training ? h.accentInk : c.ink2
  return (
    <Animated.View
      importantForAccessibility="no-hide-descendants"
      accessibilityElementsHidden
      style={[
        styles.pill,
        { backgroundColor: training ? h.soft : c.sunken, opacity: pill, transform: [{ scale: pill.interpolate({ inputRange: [0, 1], outputRange: [0.92, 1] }) }] },
      ]}
    >
      <LiveDot color={training ? h.accent : c.ink3} calm={!training} />
      {partnerSpecies ? (
        <Animated.View
          style={[
            styles.sprite,
            {
              opacity: pop,
              transform: [
                { scale: pop.interpolate({ inputRange: [0, 1], outputRange: [0.6, 1] }) },
                { translateY: hop.interpolate({ inputRange: [0, 1], outputRange: [0, -2] }) },
              ],
            },
          ]}
        >
          <PokemonSprite id={partnerSpecies} fit={18} maxScale={1} centered asleep={!training} />
        </Animated.View>
      ) : null}
      <AppText role="label" numberOfLines={1} style={{ color: ink, fontSize: 12, lineHeight: 16 }}>
        {view.title}
      </AppText>
      <Animated.View style={{ opacity: clock }}>
        <AppText role="label" style={{ color: ink, fontSize: 12, lineHeight: 16, fontVariant: ['tabular-nums'] }}>
          {view.clock}
        </AppText>
      </Animated.View>
    </Animated.View>
  )
}

const styles = StyleSheet.create({
  pill: { flexDirection: 'row', alignItems: 'center', gap: 6, height: 24, paddingLeft: 8, paddingRight: 10, borderRadius: 12, alignSelf: 'flex-start' },
  sprite: { width: 18, height: 18, alignItems: 'center', justifyContent: 'center', overflow: 'visible' },
})
