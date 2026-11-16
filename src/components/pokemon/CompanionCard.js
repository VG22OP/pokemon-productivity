import { useEffect, useRef } from 'react'
import { Animated, Pressable, StyleSheet, View } from 'react-native'
import { Ionicons } from '@expo/vector-icons'
import { useTheme } from '../../theme/ThemeContext'
import { motion, radius } from '../../theme/tokens'
import { feedback } from '../../services/feedback'
import { AppText } from '../ui/AppText'
import { PokemonSprite } from './PokemonSprite'

// "Bring it to your sessions" as a card in the page's own language: the Pokémon on its disc,
// a title and one line, and a round toggle that springs from + to ✓. When active the card
// takes the type's tint and offers a quiet way to send it back.
export function CompanionCard({ id, name, active, partnerName, onToggle }) {
  const { c, h } = useTheme()
  const v = useRef(new Animated.Value(active ? 1 : 0)).current
  const press = useRef(new Animated.Value(1)).current

  useEffect(() => {
    Animated.timing(v, { toValue: active ? 1 : 0, duration: 420, easing: motion.ease.spring, useNativeDriver: true }).start()
  }, [active, v])

  const pressTo = (to, d) => Animated.timing(press, { toValue: to, duration: d, easing: motion.ease.spring, useNativeDriver: true }).start()
  const plus = v.interpolate({ inputRange: [0, 1], outputRange: [1, 0] })

  return (
    <Pressable
      onPress={() => {
        feedback[active ? 'tap' : 'quest']()
        onToggle()
      }}
      onPressIn={() => pressTo(0.97, motion.duration.press)}
      onPressOut={() => pressTo(1, motion.duration.release)}
      accessibilityRole="switch"
      accessibilityState={{ checked: active }}
      accessibilityLabel={active ? `${name} is your session companion. Tap to send it back.` : `Bring ${name} to your sessions`}
    >
      <Animated.View
        style={[
          styles.card,
          { backgroundColor: active ? h.soft : c.surface, borderColor: active ? 'transparent' : c.lineStrong, transform: [{ scale: press }] },
        ]}
      >
        <View style={[styles.disc, { backgroundColor: h.disc }]}>
          <PokemonSprite id={id} fit={42} maxScale={1.2} centered />
        </View>

        <View style={{ flex: 1, gap: 2 }}>
          <AppText role="bodyStrong" fit>
            {active ? 'On screen in sessions' : 'Show in sessions'}
          </AppText>
          <AppText role="caption" tone="ink2" fit>
            {active ? `Tap to send it back · EXP still goes to ${partnerName}` : `Just for looks · EXP still goes to ${partnerName}`}
          </AppText>
        </View>

        {/* + springs into ✓; the circle fills with the type colour */}
        <View style={[styles.toggle, { borderColor: active ? h.accent : c.lineStrong }]}>
          <Animated.View style={[StyleSheet.absoluteFill, { borderRadius: 20, backgroundColor: h.accent, opacity: v, transform: [{ scale: v.interpolate({ inputRange: [0, 1], outputRange: [0.4, 1] }) }] }]} />
          <Animated.View style={{ position: 'absolute', opacity: plus, transform: [{ rotate: v.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '90deg'] }) }] }}>
            <Ionicons name="add" size={22} color={c.ink} />
          </Animated.View>
          <Animated.View style={{ position: 'absolute', opacity: v, transform: [{ scale: v.interpolate({ inputRange: [0, 1], outputRange: [0.5, 1] }) }] }}>
            <Ionicons name="checkmark" size={20} color="#FFFFFF" />
          </Animated.View>
        </View>
      </Animated.View>
    </Pressable>
  )
}

const styles = StyleSheet.create({
  card: { flexDirection: 'row', alignItems: 'center', gap: 14, padding: 12, paddingRight: 14, borderRadius: radius.panel, borderWidth: 1 },
  disc: { width: 56, height: 56, borderRadius: 28, alignItems: 'center', justifyContent: 'center' },
  toggle: { width: 40, height: 40, borderRadius: 20, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
})
