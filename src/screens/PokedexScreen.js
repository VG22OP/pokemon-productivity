import { memo, useCallback, useRef } from 'react'
import { Animated, Pressable, View } from 'react-native'
import { useGame } from '../store/game'
import { REGIONS, DEX_TOTAL, regionTotal } from '../data/pokemon'
import { dexNumber } from '../data/sprites'
import { useTheme } from '../theme/ThemeContext'
import { motion } from '../theme/tokens'
import { feedback } from '../services/feedback'
import { toast, openDexEntry } from '../store/ui'
import { AppText } from '../components/ui/AppText'
import { SectionLabel } from '../components/ui/SectionLabel'
import { Reveal } from '../components/ui/Reveal'
import { ScreenList, SECTION_GAP } from '../components/ui/Screen'
import { PokedexLogo } from '../components/ui/PokedexLogo'
import { PokemonSprite } from '../components/pokemon/PokemonSprite'

// Registered: cry + bounce. Not yet: a short head-shake and a soft knock.
const DexCell = memo(function DexCell({ id, name, type, registered, partner, size = 88 }) {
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
        <PokemonSprite id={id} fit={Math.round(size * 0.7)} maxScale={1.4} centered still={!registered} tint={registered ? undefined : c.ink3} style={registered ? null : { opacity: 0.35 }} />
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
})

// One flat list of rows, a region's heading and then its evolution lines, so only the lines near the visible part are
// drawn. All of them at once is over 150 animated sprites decoding together, which is what made this screen heavy.
const ROWS = REGIONS.flatMap((region) => [{ key: region.key, region }, ...region.starters.map((line) => ({ key: `${region.key}-${line.key}`, line }))])
const FIRST_ROWS = 6 // on screen when it opens: these arrive one after another, later rows are simply there

function RegionRow({ region, dex }) {
  const owned = region.starters.flatMap((l) => l.ids).filter((id) => dex[id]).length
  return (
    <View style={{ paddingTop: SECTION_GAP }}>
      <SectionLabel right={`${owned}/${regionTotal(region)}`}>{region.name}</SectionLabel>
    </View>
  )
}

function LineRow({ line, dex, isPartner }) {
  return (
    <View style={{ flexDirection: 'row', gap: 8, paddingTop: 16 }}>
      {line.ids.map((id, stage) => (
        <DexCell
          key={id}
          id={id}
          name={line.names[stage]}
          type={line.type}
          registered={!!dex[id]}
          partner={isPartner}
          size={line.ids.length > 3 ? 72 : 88}
        />
      ))}
      {/* two-form lines keep the three-column grid */}
      {line.ids.length < 3 && <View style={{ flex: 1 }} />}
    </View>
  )
}

const selectDex = (s) => s.dex
const selectPartner = (s) => (s.partner ? `${s.partner.region}:${s.partner.index}` : null)

export function PokedexScreen() {
  const dex = useGame(selectDex)
  const partner = useGame(selectPartner)
  const dexCount = Object.keys(dex).length
  const { c, h } = useTheme()

  const renderRow = useCallback(
    ({ item, index }) => {
      const row = item.region ? (
        <RegionRow region={item.region} dex={dex} />
      ) : (
        <LineRow line={item.line} dex={dex} isPartner={partner === `${item.line.region}:${item.line.index}`} />
      )
      return index < FIRST_ROWS ? <Reveal index={index + 2}>{row}</Reveal> : row
    },
    [dex, partner],
  )

  return (
    <ScreenList
      data={ROWS}
      renderItem={renderRow}
      initialNumToRender={FIRST_ROWS}
      maxToRenderPerBatch={3}
      windowSize={5}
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
    </ScreenList>
  )
}
