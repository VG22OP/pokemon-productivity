import { useEffect, useRef, useState } from 'react'
import { Animated, StyleSheet, View } from 'react-native'
import { useTheme } from '../../theme/ThemeContext'
import { motion, radius } from '../../theme/tokens'
import { DAILY_GOAL, XP_QUEST } from '../../data/pokemon'
import { AppText } from '../ui/AppText'
import { Sparkles } from '../ui/Sparkles'

// One Poké Ball pip per session of today's goal. A pip that fills pops on a spring.
function Pip({ filled }) {
  const { c, h } = useTheme()
  const v = useRef(new Animated.Value(filled ? 1 : 0)).current
  useEffect(() => {
    Animated.timing(v, { toValue: filled ? 1 : 0, duration: filled ? 420 : 150, easing: filled ? motion.ease.spring : motion.ease.in, useNativeDriver: true }).start()
  }, [filled, v])
  return (
    <View style={{ width: 20, height: 20, borderRadius: 10, borderWidth: 1.5, borderColor: filled ? c.ink : c.lineStrong, overflow: 'hidden' }}>
      <Animated.View style={{ flex: 1, opacity: v, transform: [{ scale: v }] }}>
        <View style={{ flex: 1, backgroundColor: h.accent }} />
        <View style={{ flex: 1, backgroundColor: c.surface }} />
        <View style={{ position: 'absolute', top: 7.25, left: 0, right: 0, height: 1.5, backgroundColor: c.ink }} />
        <View style={{ position: 'absolute', top: 5.5, left: 5.5, width: 6, height: 6, borderRadius: 3, backgroundColor: c.surface, borderWidth: 1.5, borderColor: c.ink }} />
      </Animated.View>
    </View>
  )
}

export function DailyQuest({ sessions, claimed, compact }) {
  const { c, h } = useTheme()
  const [burst, setBurst] = useState(0)
  const wasClaimed = useRef(claimed)

  useEffect(() => {
    if (claimed && !wasClaimed.current) setBurst((b) => b + 1)
    wasClaimed.current = claimed
  }, [claimed])

  const done = Math.min(sessions, DAILY_GOAL)
  return (
    <View
      accessibilityLabel={`Daily goal: ${done} of ${DAILY_GOAL} focus sessions`}
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
        paddingHorizontal: 16,
        height: compact ? 54 : 64,
        borderRadius: radius.tile,
        backgroundColor: claimed ? h.soft : c.surface,
        borderWidth: StyleSheet.hairlineWidth,
        borderColor: claimed ? 'transparent' : c.lineStrong,
      }}
    >
      <View style={{ flex: 1, gap: 2 }}>
        <AppText role="hud" tone={claimed ? 'accent' : 'ink3'}>
          Daily goal
        </AppText>
        <AppText role="label" fit>
          {claimed ? `Done for today · +${XP_QUEST} EXP` : `${done} of ${DAILY_GOAL} sessions · +${XP_QUEST} EXP`}
        </AppText>
      </View>
      <View style={{ flexDirection: 'row', gap: 6 }}>
        {Array.from({ length: DAILY_GOAL }, (_, i) => (
          <Pip key={i} filled={i < done} />
        ))}
      </View>
      {burst > 0 && <Sparkles key={burst} playKey={burst} count={10} radius={90} color={h.accent} />}
    </View>
  )
}
