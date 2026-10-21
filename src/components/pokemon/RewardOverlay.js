import { useEffect, useRef } from 'react'
import { Animated, StyleSheet, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { finishMoment, openChooser } from '../../store/ui'
import { useDerived } from '../../store/game'
import { useTheme } from '../../theme/ThemeContext'
import { motion } from '../../theme/tokens'
import { BADGES } from '../../data/pokemon'
import { feedback } from '../../services/feedback'
import { AppText } from '../ui/AppText'
import { Button } from '../ui/Button'
import { Sparkles } from '../ui/Sparkles'
import { GymBadge } from './GymBadge'
import { PokemonSprite } from './PokemonSprite'
import { DialogueBox } from './DialogueBox'
import { NIGHT, styles } from './EvolutionOverlay'

// Shared shell for one-off rewards: the hero drops in on a spring while the disc
// expands on a slower ease-out, then sparkles burst. Two clocks, one moment.
function Shell({ hero, color, message, actions }) {
  const insets = useSafeAreaInsets()
  const v = useRef(new Animated.Value(0)).current
  const d = useRef(new Animated.Value(0)).current

  useEffect(() => {
    Animated.parallel([
      Animated.timing(v, { toValue: 1, duration: 480, easing: motion.ease.spring, useNativeDriver: true }),
      Animated.timing(d, { toValue: 1, duration: 700, easing: motion.ease.out, useNativeDriver: true }),
    ]).start()
  }, [v, d])

  return (
    <Animated.View style={[StyleSheet.absoluteFill, styles.root, { opacity: d.interpolate({ inputRange: [0, 0.3], outputRange: [0, 1], extrapolate: 'clamp' }), paddingBottom: insets.bottom + 24 }]}>
      <View style={styles.stage}>
        <Animated.View style={[styles.disc, { backgroundColor: 'rgba(255,255,255,0.07)', transform: [{ scale: d }] }]} />
        <Sparkles count={16} radius={140} color={color} />
        <Sparkles count={8} radius={100} color="#FFFFFF" mode="twinkle" />
        <Animated.View style={{ opacity: v, transform: [{ scale: v.interpolate({ inputRange: [0, 1], outputRange: [0.5, 1] }) }] }}>{hero}</Animated.View>
      </View>
      <View style={styles.bottom}>
        <DialogueBox>{message}</DialogueBox>
        {actions}
      </View>
    </Animated.View>
  )
}

export function BadgeOverlay({ badgeKey }) {
  const badge = BADGES.find((b) => b.key === badgeKey)
  useEffect(() => {
    feedback.badge()
  }, [])
  return (
    <Shell
      color="#F2C94C"
      hero={
        <View style={{ alignItems: 'center', gap: 20 }}>
          <GymBadge badgeKey={badgeKey} earned size={150} />
          <AppText role="hudLarge" style={{ color: '#FFFFFF' }}>
            {badge.name}
          </AppText>
        </View>
      }
      message={`You earned the ${badge.name}! ${badge.goal}.`}
      actions={<Button title="Continue" size="large" onPress={finishMoment} />}
    />
  )
}

export function MasteredOverlay() {
  const { line } = useDerived()
  const { habitatOf } = useTheme()
  useEffect(() => {
    feedback.badge()
  }, [])
  return (
    <Shell
      color={habitatOf(line.type).accent}
      hero={<PokemonSprite id={line.ids[2]} size={210} />}
      message={`${line.names[2]} is fully raised! A new partner can join your team.`}
      actions={
        <View style={{ flexDirection: 'row', gap: 12 }}>
          <Button title="Later" variant="secondary" size="large" onPress={finishMoment} containerStyle={{ flex: 1 }} />
          <Button
            title="Choose partner"
            size="large"
            onPress={() => {
              finishMoment()
              openChooser()
            }}
            containerStyle={{ flex: 1.4 }}
          />
        </View>
      }
    />
  )
}
