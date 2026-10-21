import { useEffect, useRef } from 'react'
import { Animated, View } from 'react-native'
import { useTheme } from '../../theme/ThemeContext'
import { motion, radius } from '../../theme/tokens'
import { formatMinutes } from '../../data/analytics'
import { AppText } from '../ui/AppText'
import { PokemonSprite } from '../pokemon/PokemonSprite'
import { Sparkles } from '../ui/Sparkles'

// Top three on blocks of different heights (2nd · 1st · 3rd). Blocks rise on staggered
// springs, then each partner drops onto its block; first place gets a sparkle burst.
const ORDER = [1, 0, 2]
const BLOCK = [96, 64, 44]

function Step({ entry, place, index }) {
  const { c, h } = useTheme()
  const rise = useRef(new Animated.Value(0)).current
  const drop = useRef(new Animated.Value(0)).current

  useEffect(() => {
    Animated.sequence([
      Animated.delay(index * 90),
      Animated.timing(rise, { toValue: 1, duration: 420, easing: motion.ease.spring, useNativeDriver: true }),
      Animated.timing(drop, { toValue: 1, duration: 360, easing: motion.ease.spring, useNativeDriver: true }),
    ]).start()
  }, [rise, drop, index])

  const block = BLOCK[place]
  return (
    <View style={{ flex: 1, alignItems: 'center', justifyContent: 'flex-end' }} accessibilityLabel={`Rank ${place + 1}, ${entry.username}, ${formatMinutes(entry.minutes)}`}>
      <Animated.View style={{ alignItems: 'center', opacity: drop, transform: [{ translateY: drop.interpolate({ inputRange: [0, 1], outputRange: [-18, 0] }) }] }}>
        {entry.partnerSpecies ? <PokemonSprite id={entry.partnerSpecies} fit={place === 0 ? 78 : 62} maxScale={1.6} grow centered="x" /> : null}
        {place === 0 && <Sparkles count={8} radius={50} color={h.accent} mode="twinkle" />}
      </Animated.View>
      <View style={{ alignItems: 'center', paddingVertical: 8, gap: 2, alignSelf: 'stretch' }}>
        <AppText role="label" fit>
          @{entry.username}
        </AppText>
        <AppText role="hud" tone="ink3">
          {formatMinutes(entry.minutes)}
        </AppText>
      </View>
      <Animated.View
        style={{
          alignSelf: 'stretch',
          height: block,
          borderTopLeftRadius: radius.tile,
          borderTopRightRadius: radius.tile,
          backgroundColor: place === 0 ? h.accent : entry.isMe ? h.soft : c.sunken,
          alignItems: 'center',
          paddingTop: 8,
          transformOrigin: 'bottom',
          transform: [{ scaleY: rise }],
        }}
      >
        <AppText role="hudLarge" tone={place === 0 ? 'onAccent' : 'ink2'}>
          {place + 1}
        </AppText>
      </Animated.View>
    </View>
  )
}

export function Podium({ top }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 8 }}>
      {ORDER.map((place, i) => (top[place] ? <Step key={place} entry={top[place]} place={place} index={i} /> : <View key={place} style={{ flex: 1 }} />))}
    </View>
  )
}
