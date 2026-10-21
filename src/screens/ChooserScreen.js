import { useEffect, useRef, useState } from 'react'
import { Animated, View } from 'react-native'
import { Ionicons } from '@expo/vector-icons'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { REGIONS, isRegionLocked } from '../data/pokemon'
import { choosePartner, useGameState } from '../store/game'
import { closeChooser } from '../store/ui'
import { ThemeProvider, useTheme } from '../theme/ThemeContext'
import { motion } from '../theme/tokens'
import { feedback } from '../services/feedback'
import { AppText } from '../components/ui/AppText'
import { Button } from '../components/ui/Button'
import { Segmented } from '../components/ui/Segmented'
import { PressableScale } from '../components/ui/PressableScale'
import { Plate } from '../components/pokemon/Plate'
import { PokemonSprite } from '../components/pokemon/PokemonSprite'

const REGION_OPTIONS = REGIONS.map((r) => ({ key: r.key, label: r.name }))

// New selection pops in: scale on a spring (320ms), opacity on ease-out (200ms).
function PopIn({ children }) {
  const s = useRef(new Animated.Value(0)).current
  const o = useRef(new Animated.Value(0)).current
  useEffect(() => {
    Animated.parallel([
      Animated.timing(s, { toValue: 1, duration: 320, easing: motion.ease.spring, useNativeDriver: true }),
      Animated.timing(o, { toValue: 1, duration: 200, easing: motion.ease.out, useNativeDriver: true }),
    ]).start()
  }, [s, o])
  return <Animated.View style={{ opacity: o, transform: [{ scale: s.interpolate({ inputRange: [0, 1], outputRange: [0.9, 1] }) }] }}>{children}</Animated.View>
}

function Option({ starter, selected, unavailable, locked, onPress }) {
  const { c, habitatOf } = useTheme()
  const h = habitatOf(starter.type)
  return (
    <PressableScale
      onPress={onPress}
      feedback={null}
      label={`${starter.names[0]}, ${starter.type} type${locked ? ', locked' : ''}`}
      role="radio"
      accessibilityState={{ selected, disabled: unavailable }}
      containerStyle={{ flex: 1 }}
    >
      <View style={{ alignItems: 'center', gap: 8, opacity: unavailable && !locked ? 0.45 : 1 }}>
        <View
          style={{
            width: 76,
            height: 76,
            borderRadius: 38,
            alignItems: 'center',
            justifyContent: 'center',
            backgroundColor: selected ? h.disc : c.sunken,
            borderWidth: 1.5,
            borderColor: selected ? h.accent : 'transparent',
          }}
        >
          <PokemonSprite id={starter.ids[0]} fit={54} maxScale={1.3} centered tint={locked ? c.ink3 : undefined} style={locked ? { opacity: 0.45 } : null} />
          {locked && (
            <View style={{ position: 'absolute', bottom: -2, right: -2, width: 26, height: 26, borderRadius: 13, backgroundColor: c.inverse, alignItems: 'center', justifyContent: 'center' }}>
              <Ionicons name="lock-closed" size={13} color={c.onInverse} />
            </View>
          )}
        </View>
        <View style={{ alignItems: 'center', gap: 2, alignSelf: 'stretch' }}>
          <AppText role="label" tone={selected ? 'ink' : 'ink2'} fit>
            {starter.names[0]}
          </AppText>
          <AppText role="hud" style={{ color: selected && !locked ? h.accentInk : c.ink3 }}>
            {locked ? 'Locked' : unavailable ? 'Raised' : starter.type}
          </AppText>
        </View>
      </View>
    </PressableScale>
  )
}

function Content({ next, regionKey, setRegionKey, picked, setPicked, isUnavailable, isLocked }) {
  const insets = useSafeAreaInsets()
  const [stage, setStage] = useState(0)
  const region = REGIONS.find((r) => r.key === regionKey)
  const starter = region.starters[picked]
  const locked = isLocked(region)
  const size = Math.max(160, Math.min(stage, 320))

  // A locked partner can still be previewed as a silhouette, it just can't be chosen.
  const pick = (i) => {
    const s = region.starters[i]
    if (locked) {
      feedback.locked()
      setPicked(i)
      return
    }
    if (isUnavailable(s)) {
      feedback.locked()
      return
    }
    feedback.cry(s.ids[0])
    setPicked(i)
  }

  const changeRegion = (key) => {
    setRegionKey(key)
    const r = REGIONS.find((x) => x.key === key)
    setPicked(Math.max(0, r.starters.findIndex((s) => !isUnavailable(s))))
  }

  return (
    <View style={{ flex: 1, paddingHorizontal: 20, paddingTop: insets.top + 16, paddingBottom: insets.bottom + 16, gap: 20 }}>
      <View style={{ gap: 6 }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', minHeight: 28 }}>
          <AppText role="hud" tone="ink3">
            {next ? 'New partner' : 'PokeFocus'}
          </AppText>
          {next && (
            <PressableScale onPress={closeChooser} label="Later">
              <View style={{ height: 40, justifyContent: 'center' }}>
                <AppText role="label" tone="ink2">
                  Later
                </AppText>
              </View>
            </PressableScale>
          )}
        </View>
        <AppText role="title" fit>
          {next ? 'Choose your next partner' : 'Choose your partner'}
        </AppText>
        <AppText tone="ink2">It grows with every focus session and every task you finish.</AppText>
      </View>

      <Segmented label="Region" options={REGION_OPTIONS} value={regionKey} onChange={changeRegion} />

      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }} onLayout={(e) => setStage(e.nativeEvent.layout.height)}>
        {stage > 0 && (
          <PopIn key={starter.key}>
            <Plate line={starter} stage={0} size={size} silhouette={locked} />
          </PopIn>
        )}
      </View>

      <View style={{ flexDirection: 'row', gap: 8 }}>
        {region.starters.map((s, i) => (
          <Option key={s.key} starter={s} selected={picked === i} locked={locked} unavailable={locked || isUnavailable(s)} onPress={() => pick(i)} />
        ))}
      </View>

      <Button
        size="large"
        icon={locked ? 'lock-closed' : undefined}
        title={locked ? region.unlock.hint : `Choose ${starter.names[0]}`}
        disabled={locked || isUnavailable(starter)}
        feedback="select"
        onPress={() => choosePartner(regionKey, picked)}
      />
    </View>
  )
}

// The accent follows whichever starter is highlighted, so the button previews the partner's colour.
export function ChooserScreen({ next = false }) {
  const state = useGameState()
  const { mastered, partner } = state
  const isUnavailable = (s) => next && (mastered.includes(s.key) || (partner?.region === s.region && partner?.index === s.index))
  const isLocked = (region) => isRegionLocked(region, state)
  const [regionKey, setRegionKey] = useState('kanto')
  const [picked, setPicked] = useState(() => {
    const first = REGIONS[0].starters.findIndex((s) => !isUnavailable(s))
    return first < 0 ? 0 : next ? first : 1
  })
  const type = REGIONS.find((r) => r.key === regionKey).starters[picked].type
  return (
    <ThemeProvider habitat={type}>
      <Content
        next={next}
        regionKey={regionKey}
        setRegionKey={setRegionKey}
        picked={picked}
        setPicked={setPicked}
        isUnavailable={isUnavailable}
        isLocked={isLocked}
      />
    </ThemeProvider>
  )
}
