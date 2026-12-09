import { useEffect, useRef } from 'react'
import { Animated, View } from 'react-native'
import { Ionicons } from '@expo/vector-icons'
import { useTheme } from '../../theme/ThemeContext'
import { motion } from '../../theme/tokens'
import { AppText } from '../ui/AppText'
import { Avatar } from '../ui/Avatar'
import { Sparkles } from '../ui/Sparkles'

// Three bars that bounce at different rates while the victory song plays: the song's visual equivalent.
function Equalizer({ color, reduced }) {
  const bars = [useRef(new Animated.Value(0.4)).current, useRef(new Animated.Value(0.7)).current, useRef(new Animated.Value(0.5)).current]
  useEffect(() => {
    if (reduced) return
    const loops = bars.map((v, i) =>
      Animated.loop(
        Animated.sequence([
          Animated.timing(v, { toValue: 1, duration: [420, 560, 380][i], easing: motion.ease.inOut, useNativeDriver: true }),
          Animated.timing(v, { toValue: 0.25, duration: [380, 500, 460][i], easing: motion.ease.inOut, useNativeDriver: true }),
        ]),
      ),
    )
    loops.forEach((l) => l.start())
    return () => loops.forEach((l) => l.stop())
  }, [reduced]) // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 3, height: 16 }}>
      {bars.map((v, i) => (
        <Animated.View key={i} style={{ width: 4, height: 16, borderRadius: 2, backgroundColor: color, transformOrigin: 'bottom', transform: [{ scaleY: v }] }} />
      ))}
    </View>
  )
}

// The daily goal's own act on the Session-End Stage: the trainer's framed picture pops in (spring), the
// name follows a beat later, and the song plays. Mounted when the battle act hands over.
export function GoalAct({ avatarId, frame, username, playing, reduced }) {
  const { h } = useTheme()
  const pop = useRef(new Animated.Value(0)).current
  const name = useRef(new Animated.Value(0)).current

  useEffect(() => {
    Animated.timing(pop, { toValue: 1, duration: 420, easing: motion.ease.spring, useNativeDriver: true }).start()
    Animated.timing(name, { toValue: 1, duration: 260, delay: 140, easing: motion.ease.out, useNativeDriver: true }).start()
  }, [pop, name])

  return (
    <View style={{ alignItems: 'center', gap: 12 }}>
      <Animated.View style={{ opacity: pop, transform: [{ scale: pop.interpolate({ inputRange: [0, 1], outputRange: [0.6, 1] }) }] }}>
        {!reduced && <Sparkles count={12} radius={92} color={h.accent} />}
        {!reduced && <Sparkles count={8} radius={112} color="#FFFFFF" mode="twinkle" />}
        <Avatar id={avatarId} size={128} frame={frame} animated ring={h.accent} />
      </Animated.View>
      <Animated.View style={{ alignItems: 'center', gap: 6, opacity: name, transform: [{ translateY: name.interpolate({ inputRange: [0, 1], outputRange: [8, 0] }) }] }}>
        <AppText role="hud" style={{ color: h.accentInk }}>
          Daily goal complete
        </AppText>
        <AppText role="title" fit style={{ textAlign: 'center' }}>
          {username ? `@${username}` : 'Trainer'}
        </AppText>
        {playing ? (
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <Equalizer color={h.accent} reduced={reduced} />
            <AppText role="label" tone="ink2">
              Playing your victory song
            </AppText>
          </View>
        ) : (
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            <Ionicons name="trophy" size={14} color={h.accent} />
            <AppText role="label" tone="ink2">
              Goal reached for today
            </AppText>
          </View>
        )}
      </Animated.View>
    </View>
  )
}
