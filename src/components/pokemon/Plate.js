import { useEffect, useRef, useState } from 'react'
import { Animated, Pressable, View } from 'react-native'
import { useReducedMotion } from '../../hooks/useReducedMotion'
import { useTheme } from '../../theme/ThemeContext'
import { motion } from '../../theme/tokens'
import { dexNumber } from '../../data/sprites'
import { feedback } from '../../services/feedback'
import { AppText } from '../ui/AppText'
import { PokemonSprite, spriteSize } from './PokemonSprite'
import { TapBurst, tapReaction, tapHops } from './TapBurst'

// A Pokémon standing on one flat disc of type colour (used by the partner chooser).
// The sprite's feet sit on a fixed ground point, so every species is centred the same way.
// The disc breathes slowly; the model supplies its own idle animation. Tap: cry + hop.
// silhouette: show a locked partner as a flat shadow (no cry on tap).
export function Plate({ line, stage, size = 280, silhouette }) {
  const { c, habitatOf } = useTheme()
  const h = habitatOf(line.type)
  const reduced = useReducedMotion()
  const id = line.ids[stage]
  const disc = useRef(new Animated.Value(0)).current
  const hop = useRef(new Animated.Value(0)).current
  const react = useRef(new Animated.Value(1)).current
  const [tapKey, setTapKey] = useState(0)
  const discSize = size * 0.84
  const fit = size * 0.62
  const sprite = spriteSize(id, fit, undefined, true)
  const feet = size * 0.74 // ground point from the top

  useEffect(() => {
    if (reduced) return
    const l = Animated.loop(
      Animated.sequence([
        Animated.timing(disc, { toValue: 1, duration: 2500, easing: motion.ease.inOut, useNativeDriver: true }),
        Animated.timing(disc, { toValue: 0, duration: 2500, easing: motion.ease.inOut, useNativeDriver: true }),
      ]),
    )
    l.start()
    return () => l.stop()
  }, [reduced, disc])

  // Tap: cry plus the type's particle burst and body reaction. Locked silhouettes only knock.
  const onTap = () => {
    if (silhouette) {
      feedback.locked()
      return
    }
    feedback.poke(line.type, id)
    setTapKey((k) => k + 1)
    react.setValue(0)
    Animated.timing(react, { toValue: 1, duration: 520, easing: motion.ease.out, useNativeDriver: true }).start()
    if (tapHops(line.type)) {
      Animated.sequence([
        Animated.timing(hop, { toValue: 1, duration: 150, easing: motion.ease.out, useNativeDriver: true }),
        Animated.timing(hop, { toValue: 0, duration: 320, easing: motion.ease.spring, useNativeDriver: true }),
      ]).start()
    }
  }

  return (
    <View style={{ width: size, height: size, alignItems: 'center' }}>
      <Animated.View
        style={{
          position: 'absolute',
          top: (size - discSize) / 2,
          width: discSize,
          height: discSize,
          borderRadius: discSize / 2,
          backgroundColor: h.disc,
          transform: [{ scale: disc.interpolate({ inputRange: [0, 1], outputRange: [0.985, 1.015] }) }],
        }}
      />
      <Pressable
        onPress={onTap}
        accessibilityRole="button"
        accessibilityLabel={`${line.names[stage]}. Tap to hear its cry.`}
        style={{ position: 'absolute', top: feet - sprite.height }}
      >
        <Animated.View style={{ transform: [{ translateY: hop.interpolate({ inputRange: [0, 1], outputRange: [0, -24] }) }] }}>
          <Animated.View style={[{ transformOrigin: 'bottom' }, tapReaction(line.type, react)]}>
            <PokemonSprite id={id} fit={fit} grow centered="x" tint={silhouette ? c.ink3 : undefined} style={silhouette ? { opacity: 0.5 } : null} />
          </Animated.View>
        </Animated.View>
        {tapKey > 0 && <TapBurst type={line.type} playKey={tapKey} width={sprite.width} height={sprite.height} />}
      </Pressable>
      <View pointerEvents="none" style={{ position: 'absolute', top: 0, left: 0, right: 0, flexDirection: 'row', justifyContent: 'space-between' }}>
        <AppText role="hud" tone="ink3">
          {dexNumber(id)}
        </AppText>
        <AppText role="hud" style={{ color: h.accentInk }}>
          {line.type}
        </AppText>
      </View>
    </View>
  )
}
