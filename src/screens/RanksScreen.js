import { useCallback, useEffect, useRef, useState } from 'react'
import { Animated, FlatList, RefreshControl, Share, StyleSheet, View } from 'react-native'
import { Ionicons } from '@expo/vector-icons'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { useGame } from '../store/game'
import { useAccount, flushOutbox, refreshFriends } from '../store/account'
import { openFriends, openTrainer, toast } from '../store/ui'
import { shareText } from '../logic/share'
import { api } from '../services/api'
import { formatMinutes } from '../data/analytics'
import { LeagueBadge } from '../components/ui/LeagueBadge'
import { Avatar, avatarOf, frameOf } from '../components/ui/Avatar'
import { useTheme } from '../theme/ThemeContext'
import { motion, radius } from '../theme/tokens'
import { useReducedMotion } from '../hooks/useReducedMotion'
import { AppText } from '../components/ui/AppText'
import { Button } from '../components/ui/Button'
import { PressableScale } from '../components/ui/PressableScale'
import { Reveal } from '../components/ui/Reveal'
import { Segmented } from '../components/ui/Segmented'
import { SectionLabel } from '../components/ui/SectionLabel'
import { GUTTER, SECTION_GAP } from '../components/ui/Screen'
import { Podium } from '../components/ranks/Podium'
import { RivalCard } from '../components/ranks/RivalCard'
import { PokemonSprite } from '../components/pokemon/PokemonSprite'
import { FriendLiveBadge } from '../components/ranks/FriendLiveBadge'
import { useFriendsLive, useIsLive } from '../hooks/useFriendsLive'
import { liveFor, liveSuffix } from '../logic/friendLive'
import { serverNow } from '../store/live'

const SCOPES = [
  { key: 'friends', label: 'Friends' },
  { key: 'global', label: 'Everyone' },
]
const PAGE = 20
const selectMyAvatar = (s) => s.settings.avatar
const selectMyFrame = (s) => s.settings.frame
const EMPTY = { rows: [], me: null, trainers: 0, weekEnd: null, nextOffset: 0, loaded: false, loadingMore: false, error: null }

function resetsIn(weekEnd) {
  const ms = Math.max(0, Date.parse(weekEnd) - Date.now())
  const d = Math.floor(ms / 86400000)
  const h = Math.floor((ms % 86400000) / 3600000)
  // zero parts are left out: the pixel font draws a 0 like the letter O, so "0h" would read "OH"
  if (d) return h ? `resets in ${d}d ${h}h` : `resets in ${d}d`
  return h ? `resets in ${h}h` : `resets in ${Math.max(1, Math.floor(ms / 60000))}m`
}

// One trainer on the board. Tapping the row opens their trainer sheet (components/ranks/TrainerSheet.js).
// `live`: a friend's session right now (logic/friendLive.js), shown as a counting-down badge.
function Row({ entry, highlight, live }) {
  const { c, h } = useTheme()
  const showLive = useIsLive(live)
  return (
    <PressableScale onPress={() => openTrainer(entry)} label={`Rank ${entry.rank}, ${entry.username}${entry.isMe ? ', you' : ''}, ${formatMinutes(entry.minutes)}${liveSuffix(live, serverNow(), entry.partnerName)}. Show trainer`} scaleTo={0.98}>
    <View style={[styles.row, { borderBottomColor: c.line }, (highlight ?? entry.isMe) && { backgroundColor: h.soft, borderRadius: radius.tile, borderBottomWidth: 0 }]}>
      <AppText role="hudLarge" tone="ink3" style={{ width: 28 }} fit>
        {entry.rank}
      </AppText>
      <View style={{ width: 40, height: 40, alignItems: 'center', justifyContent: 'center' }}>
        <Avatar id={avatarOf(entry)} size={40} frame={frameOf(entry)} />
      </View>
      {/* in a session, the badge takes the partner line's place: name over badge lines up with minutes over league */}
      <View style={{ flex: 1, gap: showLive ? 4 : 0 }}>
        <AppText role="bodyStrong" fit>
          @{entry.username}
          {entry.isMe ? '  · you' : ''}
        </AppText>
        {showLive ? (
          <FriendLiveBadge live={live} partnerSpecies={entry.partnerSpecies} />
        ) : entry.partnerName ? (
          <AppText role="caption" tone="ink3" fit>
            {entry.partnerName} · Lv{entry.partnerLevel}
          </AppText>
        ) : null}
      </View>
      <View style={{ alignItems: 'flex-end', gap: 4 }}>
        <AppText role="bodyStrong" tone={entry.minutes ? 'ink' : 'ink3'} style={{ fontVariant: ['tabular-nums'] }}>
          {formatMinutes(entry.minutes)}
        </AppText>
        {/* league from this week's minutes, via the same leagueFor() the profile uses */}
        <LeagueBadge minutes={entry.minutes} size="sm" />
      </View>
    </View>
    </PressableScale>
  )
}

// Placeholder rows for a page in flight. All rows pulse together on one 1.2s loop.
function SkeletonRows({ count = 4 }) {
  const { c } = useTheme()
  const reduced = useReducedMotion()
  const pulse = useRef(new Animated.Value(0)).current
  useEffect(() => {
    if (reduced) return
    const l = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, { toValue: 1, duration: 600, easing: motion.ease.inOut, useNativeDriver: true }),
        Animated.timing(pulse, { toValue: 0, duration: 600, easing: motion.ease.inOut, useNativeDriver: true }),
      ]),
    )
    l.start()
    return () => l.stop()
  }, [pulse, reduced])
  const opacity = pulse.interpolate({ inputRange: [0, 1], outputRange: [0.45, 0.9] })
  return (
    <View accessibilityLabel="Loading trainers" accessibilityState={{ busy: true }}>
      {Array.from({ length: count }, (_, i) => (
        <Animated.View key={i} style={[styles.row, { borderBottomColor: c.line, opacity }]}>
          <View style={[styles.bone, { width: 24, backgroundColor: c.sunken }]} />
          <View style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: c.sunken }} />
          <View style={{ flex: 1, gap: 6 }}>
            <View style={[styles.bone, { width: `${55 - (i % 3) * 10}%`, backgroundColor: c.sunken }]} />
            <View style={[styles.bone, { width: '30%', height: 8, backgroundColor: c.sunken }]} />
          </View>
          <View style={[styles.bone, { width: 44, backgroundColor: c.sunken }]} />
        </Animated.View>
      ))}
    </View>
  )
}

// The trainer's own standing, always visible above the board.
function YourRank({ me, total }) {
  const { c, h } = useTheme()
  if (!me) return null
  return (
    <View style={[styles.you, { backgroundColor: h.soft }]}>
      <View style={{ gap: 2 }}>
        <AppText role="hud" tone="accent">
          Your rank
        </AppText>
        <AppText role="stat">
          #{me.rank}
          <AppText role="label" tone="ink2">
            {'  '}of {total}
          </AppText>
        </AppText>
      </View>
      <View style={{ alignItems: 'flex-end', gap: 2 }}>
        <AppText role="hud" tone="ink3">
          This week
        </AppText>
        <AppText role="bodyStrong" style={{ color: me.minutes ? c.ink : c.ink3, fontVariant: ['tabular-nums'] }}>
          {formatMinutes(me.minutes)}
        </AppText>
        <LeagueBadge minutes={me.minutes} size="sm" />
      </View>
    </View>
  )
}

export function RanksScreen() {
  const insets = useSafeAreaInsets()
  const { c, h } = useTheme()
  const { status, incoming } = useAccount()
  const [scope, setScope] = useState('friends') // friends first: the board you actually race on
  const [boards, setBoards] = useState({ friends: EMPTY, global: EMPTY })
  const [refreshing, setRefreshing] = useState(false)
  const board = boards[scope]
  const inflight = useRef({})
  const signedIn = status === 'ready'
  // friends in a session right now, polled only while the friends board is on screen
  const friendsLive = useFriendsLive(signedIn && scope === 'friends')
  const liveOf = (entry) => (scope === 'friends' && !entry.isMe ? liveFor(friendsLive, entry.username) : null)

  const patch = (s, p) => setBoards((b) => ({ ...b, [s]: { ...b[s], ...p } }))

  // First page (also used by pull-to-refresh).
  const loadFirst = useCallback(
    async (s) => {
      patch(s, { error: null })
      try {
        await flushOutbox() // your latest sessions count before the board is read
        const d = await api.leaderboard({ signedIn, scope: s, offset: 0, limit: PAGE })
        patch(s, { rows: d.rows, me: d.me, trainers: d.trainers, weekEnd: d.weekEnd, nextOffset: d.nextOffset, loaded: true })
      } catch (e) {
        patch(s, { error: e.message, loaded: true })
      }
    },
    [signedIn],
  )

  // Next page when the list nears its end. One request per scope at a time.
  const loadMore = async () => {
    const s = scope
    const b = boards[s]
    if (!b.loaded || b.nextOffset == null || inflight.current[s]) return
    inflight.current[s] = true
    patch(s, { loadingMore: true })
    try {
      const d = await api.leaderboard({ signedIn, scope: s, offset: b.nextOffset, limit: PAGE })
      setBoards((all) => {
        const cur = all[s]
        const seen = new Set(cur.rows.map((r) => r.rank))
        return { ...all, [s]: { ...cur, rows: [...cur.rows, ...d.rows.filter((r) => !seen.has(r.rank))], nextOffset: d.nextOffset, me: d.me ?? cur.me, loadingMore: false } }
      })
    } catch {
      patch(s, { loadingMore: false })
    } finally {
      inflight.current[s] = false
    }
  }

  // Sessions uploaded after studying offline change the board: when the queue empties, read it again.
  const waiting = useGame((s) => s.outbox.length)
  const lastWaiting = useRef(waiting)
  useEffect(() => {
    if (waiting < lastWaiting.current && boards[scope].loaded) loadFirst(scope)
    lastWaiting.current = waiting
  }, [waiting]) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!boards[scope].loaded) loadFirst(scope)
    refreshFriends()
  }, [scope, loadFirst]) // eslint-disable-line react-hooks/exhaustive-deps

  const onRefresh = async () => {
    setRefreshing(true)
    await loadFirst(scope)
    setRefreshing(false)
  }

  // Podium only for trainers who actually trained; everyone else is in the list.
  // Your own picture comes from this phone, so it matches your profile at once and offline; the server
  // copy (which other people see) catches up after the next sync.
  const myAvatar = useGame(selectMyAvatar)
  const myFrame = useGame(selectMyFrame)
  const rows = board.rows.map((r) => (r.isMe ? { ...r, avatarSpecies: myAvatar ?? r.avatarSpecies, frame: myFrame } : r))
  const share = async () => {
    try {
      await Share.share({ message: shareText({ scope, rows, me: board.me, total: board.trainers, resets: board.weekEnd ? resetsIn(board.weekEnd) : null }) })
    } catch {
      toast('Couldn’t open sharing. Please try again.')
    }
  }
  const podium = rows.slice(0, 3).filter((r) => r.minutes > 0)
  const list = rows.slice(podium.length)
  const friendsOnlyMe = scope === 'friends' && board.loaded && !board.error && board.trainers <= 1

  const header = (
    <View style={{ gap: SECTION_GAP, paddingBottom: 12 }}>
      <Reveal index={0} style={{ gap: 4 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
          <AppText role="title">Ranks</AppText>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <PressableScale onPress={share} disabled={!board.loaded || !!board.error} label="Share this week's ranks">
            <View style={[styles.shareBtn, { backgroundColor: c.surface, borderColor: c.lineStrong }]}>
              <Ionicons name="share-social-outline" size={18} color={c.ink} />
            </View>
          </PressableScale>
          <PressableScale onPress={openFriends} label={incoming ? `Friends, ${incoming} new requests` : 'Friends'}>
            <View style={[styles.addBtn, { backgroundColor: c.surface, borderColor: c.lineStrong }]}>
              <Ionicons name="person-add-outline" size={17} color={c.ink} />
              <AppText role="label" numberOfLines={1} maxFontSizeMultiplier={1.15} style={{ fontSize: 14, lineHeight: 18 }}>
                Add friends
              </AppText>
              {incoming > 0 && (
                <View style={[styles.badge, { backgroundColor: h.accent, borderColor: c.bg }]}>
                  <AppText role="caption" style={{ color: '#FFFFFF', fontSize: 10, lineHeight: 12 }}>
                    {incoming}
                  </AppText>
                </View>
              )}
            </View>
          </PressableScale>
          </View>
        </View>
        <AppText role="hudLarge" tone="ink2" fit>Focus minutes this week{board.weekEnd ? ` · ${resetsIn(board.weekEnd)}` : ''}</AppText>
      </Reveal>

      <Reveal index={1}>
        <Segmented label="Leaderboard" options={SCOPES} value={scope} onChange={setScope} />
      </Reveal>

      {board.loaded && !board.error && !friendsOnlyMe ? <YourRank me={board.me} total={board.trainers} /> : null}

      {board.error ? (
        <View style={{ alignItems: 'center', gap: 12, paddingVertical: 32 }}>
          <AppText role="heading">Couldn’t load the ranks</AppText>
          <AppText tone="ink2" style={{ textAlign: 'center' }}>
            {board.error}
          </AppText>
          <Button title="Try again" variant="secondary" icon="refresh" onPress={() => loadFirst(scope)} />
        </View>
      ) : friendsOnlyMe ? (
        <View style={[styles.invite, { borderColor: c.lineStrong }]}>
          <RivalCard />
          <AppText role="heading">Compete with your friends</AppText>
          <AppText tone="ink2" style={{ textAlign: 'center', maxWidth: 280 }}>
            Add friends by trainer name or scan their QR. This board is just you and them, every week.
          </AppText>
          <Button title="Add friends" icon="person-add" shape="rounded" onPress={openFriends} feedback="select" />
        </View>
      ) : board.loaded && podium.length > 0 ? (
        <Podium top={podium} onOpen={openTrainer} liveOf={liveOf} />
      ) : null}

      {board.loaded && !board.error && !friendsOnlyMe && list.length > 0 ? (
        <SectionLabel right={`${board.trainers} trainers`}>{podium.length ? (scope === 'friends' ? 'The rest of the crew' : 'Everyone else') : 'Standings'}</SectionLabel>
      ) : null}
    </View>
  )

  const showList = board.loaded && !board.error && !friendsOnlyMe
  return (
    <FlatList
      data={showList ? list : []}
      keyExtractor={(r) => `${scope}-${r.rank}-${r.username}`}
      renderItem={({ item }) => <Row entry={item} live={liveOf(item)} />}
      extraData={friendsLive}
      ListHeaderComponent={header}
      ListFooterComponent={
        !board.loaded ? (
          <SkeletonRows count={6} />
        ) : board.loadingMore ? (
          <SkeletonRows count={3} />
        ) : showList && board.nextOffset == null && board.rows.length > 0 ? (
          <AppText role="caption" tone="ink3" style={{ textAlign: 'center', paddingVertical: 20 }}>
            That’s everyone this week
          </AppText>
        ) : null
      }
      onEndReached={loadMore}
      onEndReachedThreshold={0.4}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={c.ink3} />}
      contentContainerStyle={{ paddingHorizontal: GUTTER, paddingTop: insets.top + 16, paddingBottom: 32 }}
      showsVerticalScrollIndicator={false}
    />
  )
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 60, paddingHorizontal: 8, paddingVertical: 8, borderBottomWidth: StyleSheet.hairlineWidth },
  bone: { height: 12, borderRadius: 6 },
  you: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', padding: 16, borderRadius: radius.panel },
  round: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center', borderWidth: 1 },
  shareBtn: { width: 40, height: 40, borderRadius: 12, alignItems: 'center', justifyContent: 'center', borderWidth: 1 },
  addBtn: { height: 40, paddingHorizontal: 14, borderRadius: 12, flexDirection: 'row', alignItems: 'center', gap: 8, borderWidth: 1 },
  badge: { position: 'absolute', top: -4, right: -4, minWidth: 18, height: 18, paddingHorizontal: 4, borderRadius: 9, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  invite: { alignItems: 'center', gap: 10, paddingVertical: 32, paddingHorizontal: 20, borderWidth: 1, borderStyle: 'dashed', borderRadius: radius.panel },
})
