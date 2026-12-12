import { useEffect, useRef } from 'react'
import { Animated, Pressable, StyleSheet, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { useUi, closeTrainer } from '../../store/ui'
import { formatMinutes } from '../../data/analytics'
import { leagueFor } from '../../data/leagues'
import { frameById, TIERS } from '../../data/frames'
import { useTheme } from '../../theme/ThemeContext'
import { motion, radius } from '../../theme/tokens'
import { COLUMN_MAX } from '../../logic/layout'
import { AppText } from '../ui/AppText'
import { Avatar, avatarOf, frameOf } from '../ui/Avatar'
import { Button } from '../ui/Button'
import { ShieldEmblem } from '../ui/ShieldEmblem'
import { PokemonSprite } from '../pokemon/PokemonSprite'

const MEDALS = ['#E8B820', '#B5BDC9', '#C98B5B'] // gold, silver and bronze for the top three

function Sheet({ entry }) {
  const insets = useSafeAreaInsets()
  const { c } = useTheme()
  const enter = useRef(new Animated.Value(0)).current
  const closing = useRef(false)
  const league = leagueFor(entry.minutes)
  const frame = frameById(frameOf(entry)) ?? frameById('classic') // a frame this app doesn't know shows as Classic
  const tier = TIERS[frame.tier]

  useEffect(() => {
    Animated.timing(enter, { toValue: 1, duration: 250, easing: motion.ease.out, useNativeDriver: true }).start()
  }, [enter])

  // exits faster than it enters (150 ms ease-in)
  const close = () => {
    if (closing.current) return
    closing.current = true
    Animated.timing(enter, { toValue: 0, duration: 150, easing: motion.ease.in, useNativeDriver: true }).start(() => closeTrainer())
  }

  const medal = MEDALS[entry.rank - 1]
  return (
    <View style={[StyleSheet.absoluteFill, styles.root]} accessibilityViewIsModal>
      <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(0, 0, 0, 0.6)', opacity: enter }]}>
        <Pressable style={StyleSheet.absoluteFill} onPress={close} accessibilityRole="button" accessibilityLabel="Close" />
      </Animated.View>
      <Animated.View
        style={[
          styles.sheet,
          {
            backgroundColor: c.surface,
            borderColor: c.lineStrong,
            paddingBottom: insets.bottom + 20,
            opacity: enter,
            transform: [{ translateY: enter.interpolate({ inputRange: [0, 1], outputRange: [48, 0] }) }],
          },
        ]}
      >
        <View style={[styles.handle, { backgroundColor: c.lineStrong }]} />
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 16 }}>
          <Avatar id={avatarOf(entry)} size={112} frame={frameOf(entry)} animated />
          <View style={{ flex: 1, gap: 6 }}>
            <View style={[styles.rank, { backgroundColor: medal ? `${medal}33` : c.sunken }]}>
              <AppText role="hudLarge" style={{ color: medal ?? c.ink2 }}>
                #{entry.rank}
              </AppText>
            </View>
            <AppText role="title" fit>
              @{entry.username}
            </AppText>
            {entry.isMe ? (
              <AppText role="caption" tone="ink3">
                That’s you
              </AppText>
            ) : null}
          </View>
        </View>

        <View style={[styles.panel, { backgroundColor: c.sunken }]}>
          <ShieldEmblem league={league} width={52} />
          <View style={{ flex: 1, gap: 2 }}>
            <AppText role="hud" tone="ink3">
              This week
            </AppText>
            <AppText role="stat" style={{ fontSize: 26, lineHeight: 30 }}>
              {formatMinutes(entry.minutes)}
            </AppText>
            <AppText role="label" style={{ color: league.color }}>
              {league.name} league
            </AppText>
          </View>
        </View>

        <View style={{ flexDirection: 'row', gap: 10 }}>
          {entry.partnerSpecies ? (
            <View style={[styles.panel, styles.half, { backgroundColor: c.sunken }]}>
              <PokemonSprite id={entry.partnerSpecies} fit={44} maxScale={1.6} centered />
              <View style={{ flex: 1, gap: 2 }}>
                <AppText role="hud" tone="ink3">
                  Partner
                </AppText>
                <AppText role="bodyStrong" fit>
                  {entry.partnerName}
                </AppText>
                <AppText role="caption" tone="ink2">
                  Lv{entry.partnerLevel}
                </AppText>
              </View>
            </View>
          ) : null}
          <View style={[styles.panel, styles.half, { backgroundColor: c.sunken }]}>
            <View style={{ flex: 1, gap: 2 }}>
              <AppText role="hud" tone="ink3">
                Frame
              </AppText>
              <AppText role="bodyStrong" fit>
                {frame.name}
              </AppText>
              <AppText role="caption" style={{ color: tier.ink ?? c.ink2 }}>
                {tier.label} · {tier.rarity}
              </AppText>
            </View>
          </View>
        </View>

        <Button title="Close" variant="secondary" shape="rounded" onPress={close} />
      </Animated.View>
    </View>
  )
}

// A trainer from the leaderboard, opened from the podium or a row (ui.openTrainer), as a bottom sheet at
// the app root: who they are, their league and time this week, their partner and the frame they wear.
export function TrainerSheet() {
  const entry = useUi((s) => s.trainer)
  if (!entry) return null
  return <Sheet key={`${entry.username}-${entry.rank}`} entry={entry} />
}

const styles = StyleSheet.create({
  root: { zIndex: 70, elevation: 70, justifyContent: 'flex-end' },
  // on wide screens the sheet keeps the app's column width, centred (logic/layout.js)
  sheet: { width: '100%', maxWidth: COLUMN_MAX, alignSelf: 'center', borderTopLeftRadius: 28, borderTopRightRadius: 28, borderWidth: StyleSheet.hairlineWidth, paddingHorizontal: 20, paddingTop: 10, gap: 16 },
  handle: { alignSelf: 'center', width: 40, height: 4, borderRadius: 2, marginBottom: 4 },
  rank: { alignSelf: 'flex-start', borderRadius: radius.pill, paddingHorizontal: 10, paddingVertical: 4 },
  panel: { flexDirection: 'row', alignItems: 'center', gap: 14, padding: 14, borderRadius: 18 },
  half: { flex: 1 },
})
