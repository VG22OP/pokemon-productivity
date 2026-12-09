import { useEffect, useRef, useState } from 'react'
import { Animated, StyleSheet, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { finishMoment, toast } from '../../store/ui'
import { useGame, setFrame } from '../../store/game'
import { usePokemon } from '../../hooks/usePokemon'
import { useReducedMotion } from '../../hooks/useReducedMotion'
import { feedback } from '../../services/feedback'
import { achievementById } from '../../data/achievements'
import { frameById, TIERS } from '../../data/frames'
import { motion } from '../../theme/tokens'
import { Avatar } from '../ui/Avatar'
import { Button } from '../ui/Button'
import { FrameArt } from '../ui/FrameArt'
import { Sparkles } from '../ui/Sparkles'
import { OverlayTitle } from './OverlayTitle'
import { LightRays } from './leagueParts'
import { styles } from './EvolutionOverlay'

const SIZE = 156
const LAND_AT = 520

const selectAvatar = (s) => s.settings.avatar

// An achievement completed (queued by store/achievements.js): the trainer's picture appears, then the frame
// they just earned drops onto it and locks in, with light in the tier's colour. Beats on their own clocks:
// picture pops (360 ms spring), frame drops from 1.4× (300 ms ease-out, then a 220 ms settle), rays fade in,
// sparkles burst, the words and buttons follow.
export function AchievementOverlay({ id }) {
  const insets = useSafeAreaInsets()
  const reduced = useReducedMotion()
  const achievement = achievementById(id)
  const frame = frameById(achievement?.frame.id)
  const tier = TIERS[frame?.tier ?? 'classic']
  const avatar = useGame(selectAvatar)
  const { spriteId } = usePokemon()
  const [landed, setLanded] = useState(false)
  const enter = useRef(new Animated.Value(0)).current
  const pop = useRef(new Animated.Value(0)).current
  const drop = useRef(new Animated.Value(0)).current
  const rest = useRef(new Animated.Value(0)).current

  useEffect(() => {
    Animated.timing(enter, { toValue: 1, duration: 250, easing: motion.ease.out, useNativeDriver: true }).start()
    Animated.timing(pop, { toValue: 1, duration: 360, delay: 100, easing: motion.ease.spring, useNativeDriver: true }).start()
    Animated.timing(drop, { toValue: 1, duration: reduced ? 200 : 300, delay: LAND_AT - 300, easing: motion.ease.out, useNativeDriver: true }).start()
    const t = setTimeout(() => {
      setLanded(true)
      feedback.badge()
      Animated.timing(rest, { toValue: 1, duration: 260, easing: motion.ease.out, useNativeDriver: true }).start()
    }, LAND_AT)
    return () => clearTimeout(t)
  }, [enter, pop, drop, rest, reduced])

  if (!achievement || !frame) return null
  const equip = () => {
    if (setFrame(frame.id)) toast(`${frame.name} frame equipped`)
    finishMoment()
  }

  return (
    <Animated.View style={[StyleSheet.absoluteFill, styles.root, { opacity: enter, paddingBottom: insets.bottom + 24 }]} accessibilityViewIsModal>
      <View style={styles.stage}>
        {landed && <LightRays color={tier.ink} size={320} reduced={reduced} />}
        <Animated.View style={{ opacity: pop, transform: [{ scale: pop.interpolate({ inputRange: [0, 1], outputRange: [0.7, 1] }) }] }}>
          <Avatar id={avatar ?? spriteId} size={SIZE} frame="classic" />
          <Animated.View
            style={[
              StyleSheet.absoluteFill,
              {
                opacity: drop,
                transform: [{ scale: reduced ? 1 : drop.interpolate({ inputRange: [0, 1], outputRange: [1.4, 1] }) }],
              },
            ]}
          >
            <FrameArt frameId={frame.id} size={SIZE} animated={landed} />
          </Animated.View>
          {landed && !reduced && <Sparkles count={18} radius={120} color={tier.ink} />}
          {landed && !reduced && <Sparkles count={8} radius={96} color="#FFFFFF" mode="twinkle" />}
        </Animated.View>
      </View>

      <View style={styles.bottom}>
        {landed ? (
          <OverlayTitle
            kicker="Achievement complete"
            title={achievement.title}
            caption={`New ${tier.label} frame: ${frame.name} · ${tier.rarity}`}
            chipColor={tier.ink}
            chipText="#13161C"
          />
        ) : (
          <View style={{ height: 112 }} />
        )}
        <Animated.View pointerEvents={landed ? 'auto' : 'none'} style={{ gap: 10, opacity: rest }}>
          <Button title="Equip frame" icon="sparkles" size="large" shape="rounded" feedback="select" onPress={equip} />
          <Button title="Later" variant="quiet" onPress={finishMoment} />
        </Animated.View>
      </View>
    </Animated.View>
  )
}
