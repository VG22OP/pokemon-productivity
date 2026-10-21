import { useEffect, useRef } from 'react'
import { Animated, StyleSheet, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { finishMoment, openChooser } from '../../store/ui'
import { useDerived } from '../../store/game'
import { useTheme } from '../../theme/ThemeContext'
import { motion } from '../../theme/tokens'
import { feedback } from '../../services/feedback'
import { Button } from '../ui/Button'
import { Sparkles } from '../ui/Sparkles'
import { PokemonSprite } from './PokemonSprite'
import { OverlayTitle } from './OverlayTitle'
import { styles } from './EvolutionOverlay'

// Partner fully raised: the final form drops in on a spring while the disc expands on a slower
// ease-out, then sparkles burst. Offers to bring in a new partner.
export function MasteredOverlay() {
  const insets = useSafeAreaInsets()
  const { line } = useDerived()
  const { habitatOf } = useTheme()
  const v = useRef(new Animated.Value(0)).current
  const d = useRef(new Animated.Value(0)).current

  useEffect(() => {
    feedback.badge()
    Animated.parallel([
      Animated.timing(v, { toValue: 1, duration: 480, easing: motion.ease.spring, useNativeDriver: true }),
      Animated.timing(d, { toValue: 1, duration: 700, easing: motion.ease.out, useNativeDriver: true }),
    ]).start()
  }, [v, d])

  return (
    <Animated.View
      style={[StyleSheet.absoluteFill, styles.root, { opacity: d.interpolate({ inputRange: [0, 0.3], outputRange: [0, 1], extrapolate: 'clamp' }), paddingBottom: insets.bottom + 24 }]}
    >
      <View style={styles.stage}>
        <Animated.View style={[styles.disc, { backgroundColor: 'rgba(255,255,255,0.07)', transform: [{ scale: d }] }]} />
        <Sparkles count={16} radius={140} color={habitatOf(line.type).accent} />
        <Sparkles count={8} radius={100} color="#FFFFFF" mode="twinkle" />
        <Animated.View style={{ opacity: v, transform: [{ scale: v.interpolate({ inputRange: [0, 1], outputRange: [0.5, 1] }) }] }}>
          <PokemonSprite id={line.ids.at(-1)} fit={220} maxScale={2.6} grow centered />
        </Animated.View>
      </View>
      <View style={styles.bottom}>
        <OverlayTitle
          kicker="Fully raised"
          title={line.names.at(-1)}
          caption="A new partner can join your team"
          chipColor={habitatOf(line.type).accent}
          chipText="#FFFFFF"
        />
        <View style={{ flexDirection: 'row', gap: 12 }}>
          <Button title="Later" variant="secondary" size="large" onPress={finishMoment} containerStyle={{ flex: 1 }} />
          <Button
            title="New partner"
            size="large"
            onPress={() => {
              finishMoment()
              openChooser()
            }}
            containerStyle={{ flex: 1.3 }}
          />
        </View>
      </View>
    </Animated.View>
  )
}
