import { useEffect, useRef } from 'react'
import { Animated, StyleSheet, View } from 'react-native'
import { Ionicons } from '@expo/vector-icons'
import { useTheme } from '../../theme/ThemeContext'
import { motion } from '../../theme/tokens'
import { useReducedMotion } from '../../hooks/useReducedMotion'
import { useServerNow } from '../../hooks/useFriendsLive'
import { liveView } from '../../logic/friendLive'
import { AppText } from '../ui/AppText'
import { LiveDot } from '../friends/LiveDot'
import { PokemonSprite } from '../pokemon/PokemonSprite'

// A friend's session, live, on the friends board: "Training 12:04" with their partner hopping beside it, or
// "Break 3:20" with the partner asleep. Counts down every second from the end time the server sent, and
// disappears by itself when the session ends. `live`: { mode, endsAt } (logic/friendLive.js), null for nothing.
// compact: only a mark (live dot, or a moon on a break) and the time, for the podium, whose columns are about
// 106 px wide on a phone. It sits on the trainer's picture, so it is opaque with a ring in the page colour.
// The board row's own label reads it to screen readers (liveLabel), so the pill itself is decorative to them.
export function FriendLiveBadge({ live, partnerSpecies, compact }) {
  if (!live) return null
  return <Ticking live={live} partnerSpecies={partnerSpecies} compact={compact} />
}

function Ticking({ live, partnerSpecies, compact }) {
  const view = liveView(live, useServerNow())
  if (!view) return null
  // a new kind (training -> break) plays the entrance again
  return <Pill key={view.kind} view={view} partnerSpecies={partnerSpecies} compact={compact} />
}

// Entrance in three parts on their own timings: the pill fades and settles (240 ms), the partner pops in a
// beat later (220 ms spring), the clock fades in last (200 ms). After that the dot breathes and, while training,
// the partner hops on a 1.1 s beat, so the pieces never move in step. The clock itself changes without animation:
// it updates every second.
function Pill({ view, partnerSpecies, compact }) {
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
  const fill = training ? h.soft : c.sunken
  const showPartner = !compact && !!partnerSpecies
  return (
    <Animated.View
      importantForAccessibility="no-hide-descendants"
      accessibilityElementsHidden
      style={[
        compact && [styles.ring, { backgroundColor: c.bg }],
        { alignSelf: compact ? 'center' : 'flex-start', maxWidth: '100%', opacity: pill, transform: [{ scale: pill.interpolate({ inputRange: [0, 1], outputRange: [0.92, 1] }) }] },
      ]}
    >
      <View style={[styles.pill, compact && styles.compact, { backgroundColor: fill }]}>
        {showPartner ? (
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
            <PokemonSprite id={partnerSpecies} fit={18} maxScale={1} asleep={!training} />
          </Animated.View>
        ) : training || !compact ? (
          <LiveDot color={training ? h.accent : c.ink3} calm={!training} />
        ) : (
          <Ionicons name="moon" size={10} color={ink} />
        )}
        {compact ? null : (
          <AppText role="label" numberOfLines={1} style={[styles.text, { color: ink, flexShrink: 1 }]}>
            {view.title}
          </AppText>
        )}
        <Animated.View style={{ opacity: clock }}>
          <AppText role="label" numberOfLines={1} style={[styles.text, { color: ink, fontVariant: ['tabular-nums'] }]}>
            {view.clock}
          </AppText>
        </Animated.View>
      </View>
    </Animated.View>
  )
}

const styles = StyleSheet.create({
  // 22 high, like the small league chip it lines up with in a row
  pill: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 5, height: 22, paddingLeft: 6, paddingRight: 8, borderRadius: 11 },
  compact: { height: 20, paddingLeft: 7, borderRadius: 10 },
  ring: { padding: 2, borderRadius: 12 },
  sprite: { width: 18, height: 18, alignItems: 'center', justifyContent: 'center' },
  text: { fontSize: 12, lineHeight: 16 },
})
