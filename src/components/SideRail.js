import { useEffect, useRef } from 'react'
import { Animated, StyleSheet, View } from 'react-native'
import { Ionicons } from '@expo/vector-icons'
import { PressableScale } from './ui/PressableScale'
import { PokeballIcon } from './ui/PokeballIcon'
import { AppText } from './ui/AppText'
import { Logo } from './ui/Logo'
import { TABS } from './TabBar'
import { useTheme } from '../theme/ThemeContext'
import { motion, radius } from '../theme/tokens'
import { useAccount } from '../store/account'
import { RAIL_WIDTH } from '../logic/layout'

// Desktop navigation (logic/layout.js): the bottom tab bar's tabs, down the left edge.
// Each change runs on its own clock so the rail never moves as one block:
//   selected pill fades in (200ms ease-out) · accent rule grows down (260ms ease-out) · icon pops (400ms spring)
//   hover tint fades (120ms ease-out in, 100ms out)
function RailItem({ tab, active, onPress, dot }) {
  const { c, h } = useTheme()
  const selected = useRef(new Animated.Value(active ? 1 : 0)).current
  const rule = useRef(new Animated.Value(active ? 1 : 0)).current
  const pop = useRef(new Animated.Value(1)).current
  const hover = useRef(new Animated.Value(0)).current
  const color = active ? c.ink : c.ink2

  useEffect(() => {
    Animated.timing(selected, { toValue: active ? 1 : 0, duration: active ? motion.duration.small : motion.duration.exit, easing: active ? motion.ease.out : motion.ease.in, useNativeDriver: true }).start()
    Animated.timing(rule, { toValue: active ? 1 : 0, duration: active ? 260 : 150, easing: active ? motion.ease.out : motion.ease.in, useNativeDriver: true }).start()
    if (active) {
      pop.setValue(0.82)
      Animated.timing(pop, { toValue: 1, duration: 400, easing: motion.ease.spring, useNativeDriver: true }).start()
    }
  }, [active, selected, rule, pop])

  const tint = (toValue) => Animated.timing(hover, { toValue, duration: toValue ? 120 : 100, easing: motion.ease.out, useNativeDriver: true }).start()

  return (
    <PressableScale onPress={onPress} label={tab.label} role="tab" accessibilityState={{ selected: active }} scaleTo={0.97} onHoverIn={() => tint(1)} onHoverOut={() => tint(0)}>
      <View style={styles.item}>
        <Animated.View style={[StyleSheet.absoluteFill, styles.pill, { backgroundColor: c.sunken, opacity: hover }]} />
        <Animated.View style={[StyleSheet.absoluteFill, styles.pill, { backgroundColor: c.surface, borderColor: c.line, borderWidth: StyleSheet.hairlineWidth, opacity: selected }]} />
        <Animated.View style={[styles.rule, { backgroundColor: h.accent, transform: [{ scaleY: rule }] }]} />
        <Animated.View style={{ transform: [{ scale: pop }] }}>
          {tab.icon ? <Ionicons name={tab.icon} size={22} color={color} /> : <PokeballIcon size={22} color={color} />}
          {dot ? <View style={[styles.dot, { backgroundColor: h.accent, borderColor: c.bg }]} /> : null}
        </Animated.View>
        <AppText role="label" style={{ color, fontFamily: active ? 'Manrope_700Bold' : 'Manrope_600SemiBold' }}>
          {tab.label}
        </AppText>
      </View>
    </PressableScale>
  )
}

const selectIncoming = (s) => s.incoming

export function SideRail({ value, onChange }) {
  const { c, h, scheme } = useTheme()
  const incoming = useAccount(selectIncoming)
  return (
    <View style={[styles.rail, { backgroundColor: c.bg, borderRightColor: c.lineStrong }]}>
      <View style={styles.brand}>
        <Logo size={30} ring={c.ink} button={c.bg} accent={scheme === 'dark' ? undefined : h.accent} />
        <AppText role="heading">PokeFocus</AppText>
      </View>
      <View accessibilityRole="tablist" style={styles.items}>
        {TABS.map((t) => (
          <RailItem key={t.key} tab={t} active={t.key === value} onPress={() => onChange(t.key)} dot={t.key === 'ranks' && incoming > 0} />
        ))}
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  rail: { flex: 1, width: RAIL_WIDTH, paddingHorizontal: 16, paddingVertical: 24, gap: 28, borderRightWidth: StyleSheet.hairlineWidth },
  brand: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 12 },
  items: { gap: 4 },
  item: { flexDirection: 'row', alignItems: 'center', gap: 12, height: 44, paddingHorizontal: 12 },
  pill: { borderRadius: radius.tile },
  rule: { position: 'absolute', left: 0, top: 12, bottom: 12, width: 3, borderRadius: 2 },
  dot: { position: 'absolute', top: -1, right: -3, width: 9, height: 9, borderRadius: 5, borderWidth: 2 },
})
