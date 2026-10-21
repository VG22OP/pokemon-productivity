import { useRef, useState } from 'react'
import { Animated, Pressable, StyleSheet, View } from 'react-native'
import { useGameState } from '../../store/game'
import { BADGES } from '../../data/pokemon'
import { useTheme } from '../../theme/ThemeContext'
import { motion, radius } from '../../theme/tokens'
import { feedback } from '../../services/feedback'
import { AppText } from '../ui/AppText'
import { GymBadge } from '../pokemon/GymBadge'

function Slot({ badge, earned, selected, onPress }) {
  const { c, h } = useTheme()
  const v = useRef(new Animated.Value(0)).current
  const press = () => {
    v.setValue(0)
    Animated.timing(v, { toValue: 1, duration: 360, easing: motion.ease.out, useNativeDriver: true }).start()
    onPress()
  }
  return (
    <Pressable onPress={press} accessibilityRole="button" accessibilityLabel={`${badge.name}${earned ? ', earned' : ''}`} style={{ width: '25%', alignItems: 'center', paddingVertical: 10 }}>
      <Animated.View
        style={{
          width: 56,
          height: 56,
          borderRadius: 28,
          alignItems: 'center',
          justifyContent: 'center',
          borderWidth: selected ? 1.5 : 0,
          borderColor: earned ? h.accent : c.lineStrong,
          transform: [{ rotate: v.interpolate({ inputRange: [0, 0.3, 0.6, 1], outputRange: ['0deg', '-12deg', '8deg', '0deg'] }) }],
        }}
      >
        <GymBadge badgeKey={badge.key} earned={earned} size={36} />
      </Animated.View>
    </Pressable>
  )
}

// The case: eight slots, 4×2. Selecting one shows its name, the goal and live progress.
export function BadgeCase() {
  const state = useGameState()
  const { c, h } = useTheme()
  const [selected, setSelected] = useState(BADGES.find((b) => !state.badges[b.key])?.key ?? BADGES[0].key)
  const badge = BADGES.find((b) => b.key === selected)
  const earned = !!state.badges[selected]
  const progress = badge.test(state)

  return (
    <View style={{ borderRadius: radius.panel, borderWidth: StyleSheet.hairlineWidth, borderColor: c.lineStrong, backgroundColor: c.surface, paddingVertical: 8 }}>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', paddingHorizontal: 8 }}>
        {BADGES.map((b) => (
          <Slot
            key={b.key}
            badge={b}
            earned={!!state.badges[b.key]}
            selected={b.key === selected}
            onPress={() => {
              if (state.badges[b.key]) feedback.select()
              else feedback.tap()
              setSelected(b.key)
            }}
          />
        ))}
      </View>
      <View style={{ marginHorizontal: 16, marginTop: 4, paddingTop: 12, paddingBottom: 8, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: c.line, gap: 8 }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 12 }}>
          <AppText role="bodyStrong" fit style={{ flexShrink: 1 }}>
            {badge.name}
          </AppText>
          <AppText role="hud" tone={earned ? 'accent' : 'ink3'}>
            {earned ? 'Earned' : `${Math.round(progress * 100)}%`}
          </AppText>
        </View>
        <AppText role="caption" tone="ink2">
          {badge.goal}
        </AppText>
        {!earned && (
          <View style={{ height: 4, borderRadius: 2, backgroundColor: c.sunken, overflow: 'hidden' }}>
            <View style={{ width: `${progress * 100}%`, height: 4, backgroundColor: h.accent }} />
          </View>
        )}
      </View>
    </View>
  )
}
