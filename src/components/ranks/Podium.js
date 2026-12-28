import { useEffect, useRef } from 'react'
import { Animated, View } from 'react-native'
import { useTheme } from '../../theme/ThemeContext'
import { motion, radius } from '../../theme/tokens'
import { formatMinutes } from '../../data/analytics'
import { AppText } from '../ui/AppText'
import { Avatar, avatarOf, frameOf } from '../ui/Avatar'
import { LeagueBadge } from '../ui/LeagueBadge'
import { PressableScale } from '../ui/PressableScale'
import { Sparkles } from '../ui/Sparkles'
import { liveSuffix } from '../../logic/friendLive'
import { serverNow } from '../../store/live'
import { useIsLive } from '../../hooks/useFriendsLive'
import { FriendLiveBadge } from './FriendLiveBadge'

// Top three on blocks of different heights (2nd · 1st · 3rd). Blocks rise on staggered springs, then each
// trainer drops onto its block; first place gets a sparkle burst. Each one shows who they are at a glance —
// framed picture, name, partner and level, this week's time and league — and tapping opens their trainer sheet.
const ORDER = [1, 0, 2]
const BLOCK = [96, 64, 44]
const LIVE_OVERLAP = 10 // how far a friend's live badge hangs below their picture

function Step({ entry, place, index, onOpen, live }) {
  const { c, h } = useTheme()
  const showLive = useIsLive(live)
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
    <PressableScale
      onPress={() => onOpen?.(entry)}
      label={`Rank ${place + 1}, ${entry.username}${entry.isMe ? ', you' : ''}, ${formatMinutes(entry.minutes)}${liveSuffix(live, serverNow(), entry.partnerName)}. Show trainer`}
      scaleTo={0.97}
      containerStyle={{ flex: 1 }}
    >
      <View style={{ alignItems: 'center', justifyContent: 'flex-end' }}>
        <Animated.View style={{ alignItems: 'center', opacity: drop, transform: [{ translateY: drop.interpolate({ inputRange: [0, 1], outputRange: [-18, 0] }) }] }}>
          <Avatar id={avatarOf(entry)} size={place === 0 ? 84 : 68} frame={frameOf(entry)} animated />
          {showLive ? (
            <View style={{ position: 'absolute', left: 0, right: 0, bottom: -LIVE_OVERLAP, alignItems: 'center' }}>
              <FriendLiveBadge live={live} compact />
            </View>
          ) : null}
          {place === 0 && <Sparkles count={8} radius={50} color={h.accent} mode="twinkle" />}
        </Animated.View>
        <View style={{ alignItems: 'center', paddingTop: showLive ? LIVE_OVERLAP + 4 : 8, paddingBottom: 8, gap: 3, alignSelf: 'stretch' }}>
          <AppText role="label" fit>
            @{entry.username}
          </AppText>
          {entry.partnerName ? (
            <AppText role="caption" tone="ink3" fit>
              {entry.partnerName} · Lv{entry.partnerLevel}
            </AppText>
          ) : null}
          <AppText role="bodyStrong" style={{ fontVariant: ['tabular-nums'] }}>
            {formatMinutes(entry.minutes)}
          </AppText>
          <View style={{ alignSelf: 'center' }}>
            <LeagueBadge minutes={entry.minutes} size="sm" />
          </View>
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
    </PressableScale>
  )
}

// liveOf(entry): a friend's session right now (logic/friendLive.js), or null.
export function Podium({ top, onOpen, liveOf }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 8 }}>
      {ORDER.map((place, i) => (top[place] ? <Step key={place} entry={top[place]} place={place} index={i} onOpen={onOpen} live={liveOf?.(top[place]) ?? null} /> : <View key={place} style={{ flex: 1 }} />))}
    </View>
  )
}
