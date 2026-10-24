import { useRef } from 'react'
import { Animated, Pressable, View } from 'react-native'
import { useGameState, useDerived } from '../store/game'
import { REGIONS, DEX_TOTAL, regionTotal } from '../data/pokemon'
import { dexNumber } from '../data/sprites'
import { useTheme } from '../theme/ThemeContext'
import { motion } from '../theme/tokens'
import { feedback } from '../services/feedback'
import { toast, openDexEntry } from '../store/ui'
import { AppText } from '../components/ui/AppText'
import { SectionLabel } from '../components/ui/SectionLabel'
import { Reveal } from '../components/ui/Reveal'
import { Screen } from '../components/ui/Screen'
import { PokedexLogo } from '../components/ui/PokedexLogo'
import { PokemonSprite } from '../components/pokemon/PokemonSprite'

// Registered: cry + bounce. Not yet: a short head-shake and a soft knock.
function DexCell({ id, name, type, registered, partner, size = 88 }) {
  const { c, habitatOf } = useTheme()
  const h = habitatOf(type)
  const v = useRef(new Animated.Value(0)).current

  const onPress = () => {
    if (registered) {
      feedback.tap()
      v.setValue(0)
      Animated.timing(v, { toValue: 1, duration: 420, easing: motion.ease.out, useNativeDriver: true }).start()
      setTimeout(() => openDexEntry(id), 160) // let the bounce start, then open its full view
    } else {
      feedback.locked()
      toast('Raise a partner to register this one')
      Animated.sequence(
        [8, -7, 5, -3, 0].map((x) => Animated.timing(v, { toValue: x, duration: 55, easing: motion.ease.inOut, useNativeDriver: true })),
      ).start()
    }
  }

  const transform = registered
    ? [{ translateY: v.interpolate({ inputRange: [0, 0.35, 1], outputRange: [0, -10, 0] }) }, { scale: v.interpolate({ inputRange: [0, 0.35, 1], outputRange: [1, 1.08, 1] }) }]
    : [{ translateX: v }]

  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={registered ? `${name}, open` : 'Not registered yet'} style={{ flex: 1, alignItems: 'center', gap: 8 }}>
      <Animated.View
        style={{
          width: size,
          height: size,
          borderRadius: size / 2,
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: registered ? h.disc : c.sunken,
          borderWidth: partner ? 1.5 : 0,
          borderColor: h.accent,
          transform,
        }}
      >
        <PokemonSprite id={id} fit={Math.round(size * 0.7)} maxScale={1.4} centered tint={registered ? undefined : c.ink3} style={registered ? null : { opacity: 0.35 }} />
      </Animated.View>
      <View style={{ alignItems: 'center', gap: 2, alignSelf: 'stretch' }}>
        <AppText role="hud" tone="ink3">
          {dexNumber(id)}
        </AppText>
        <AppText role="label" tone={registered ? 'ink' : 'ink3'} fit>
          {registered ? name : '???'}
        </AppText>
      </View>
    </Pressable>
  )
}

export function PokedexScreen() {
  const { dex, partner } = useGameState()
  const { dexCount } = useDerived()
  const { c, h } = useTheme()

  return (
    <Screen
      title={
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <PokedexLogo size={48} />
          <View style={{ gap: 4 }}>
            <AppText role="hudLarge" style={{ fontSize: 24, lineHeight: 28, letterSpacing: 1 }}>
              POKÉDEX
            </AppText>
            <AppText role="hud" tone="ink3">
              NATIONAL DEX · {dexCount} OWNED
            </AppText>
          </View>
        </View>
      }
      right={
        <AppText role="hudLarge" tone="ink2">
          {dexCount}/{DEX_TOTAL}
        </AppText>
      }
    >
      <Reveal index={1}>
        <View style={{ height: 4, borderRadius: 2, backgroundColor: c.sunken, overflow: 'hidden' }}>
          <View style={{ width: `${(dexCount / DEX_TOTAL) * 100}%`, height: 4, backgroundColor: h.accent }} />
        </View>
      </Reveal>

      {REGIONS.map((region, r) => (
        <Reveal key={region.key} index={r + 2} style={{ gap: 16 }}>
          <SectionLabel right={`${region.starters.flatMap((l) => l.ids).filter((id) => dex[id]).length}/${regionTotal(region)}`}>
            {region.name}
          </SectionLabel>
          {region.starters.map((line) => (
            <View key={line.key} style={{ flexDirection: 'row', gap: 8 }}>
              {line.ids.map((id, stage) => (
                <DexCell
                  key={id}
                  id={id}
                  name={line.names[stage]}
                  type={line.type}
                  registered={!!dex[id]}
                  partner={partner?.region === line.region && partner?.index === line.index}
                  size={line.ids.length > 3 ? 72 : 88}
                />
              ))}
              {/* two-form lines keep the three-column grid */}
              {line.ids.length < 3 && <View style={{ flex: 1 }} />}
            </View>
          ))}
        </Reveal>
      ))}
    </Screen>
  )
}
