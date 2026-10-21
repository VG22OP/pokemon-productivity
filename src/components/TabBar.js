import { useEffect, useRef } from 'react'
import { Animated, StyleSheet, View } from 'react-native'
import { Ionicons } from '@expo/vector-icons'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { PressableScale } from './ui/PressableScale'
import { PokeballIcon } from './ui/PokeballIcon'
import { AppText } from './ui/AppText'
import { useTheme } from '../theme/ThemeContext'
import { motion } from '../theme/tokens'
import { useAccount } from '../store/account'

export const TABS = [
  { key: 'focus', label: 'Focus', icon: 'timer-outline' },
  { key: 'tasks', label: 'Tasks', icon: 'list-outline' },
  { key: 'dex', label: 'Pokédex', icon: null },
  { key: 'ranks', label: 'Ranks', icon: 'trophy-outline' },
  { key: 'profile', label: 'Profile', icon: 'person-circle-outline' },
]

// Active tab: ink icon and label plus a short accent rule above. The rule grows in
// (scaleX, 260ms) while the icon pops (spring, 400ms), two clocks for one change.
function Tab({ tab, active, onPress, dot }) {
  const { c, h } = useTheme()
  const rule = useRef(new Animated.Value(active ? 1 : 0)).current
  const pop = useRef(new Animated.Value(1)).current
  const color = active ? c.ink : c.ink3

  useEffect(() => {
    Animated.timing(rule, { toValue: active ? 1 : 0, duration: active ? 260 : 150, easing: active ? motion.ease.out : motion.ease.in, useNativeDriver: true }).start()
    if (active) {
      pop.setValue(0.82)
      Animated.timing(pop, { toValue: 1, duration: 400, easing: motion.ease.spring, useNativeDriver: true }).start()
    }
  }, [active, rule, pop])

  return (
    <PressableScale onPress={onPress} label={tab.label} role="tab" accessibilityState={{ selected: active }} containerStyle={{ flex: 1 }}>
      <View style={{ alignItems: 'center', gap: 4, paddingTop: 10, paddingBottom: 6 }}>
        <Animated.View style={{ position: 'absolute', top: 0, width: 20, height: 2, borderRadius: 1, backgroundColor: h.accent, transform: [{ scaleX: rule }] }} />
        <Animated.View style={{ transform: [{ scale: pop }] }}>
          {tab.icon ? <Ionicons name={tab.icon} size={22} color={color} /> : <PokeballIcon size={22} color={color} />}
          {dot ? <View style={{ position: 'absolute', top: -1, right: -3, width: 9, height: 9, borderRadius: 5, backgroundColor: h.accent, borderWidth: 2, borderColor: c.bg }} /> : null}
        </Animated.View>
        <AppText role="caption" fit style={{ color, fontFamily: active ? 'Manrope_700Bold' : 'Manrope_500Medium' }}>
          {tab.label}
        </AppText>
      </View>
    </PressableScale>
  )
}

// pending friend requests show as a dot on Ranks
const selectIncoming = (s) => s.incoming

export function TabBar({ value, onChange }) {
  const insets = useSafeAreaInsets()
  const { c } = useTheme()
  const incoming = useAccount(selectIncoming)
  return (
    <View
      accessibilityRole="tablist"
      style={{
        flexDirection: 'row',
        paddingBottom: insets.bottom + 2,
        paddingHorizontal: 12,
        backgroundColor: c.bg,
        borderTopWidth: StyleSheet.hairlineWidth,
        borderTopColor: c.lineStrong,
      }}
    >
      {TABS.map((t) => (
        <Tab key={t.key} tab={t} active={t.key === value} onPress={() => onChange(t.key)} dot={t.key === 'ranks' && incoming > 0} />
      ))}
    </View>
  )
}
