import { StyleSheet, View } from 'react-native'
import { Ionicons } from '@expo/vector-icons'
import { useTheme } from '../../theme/ThemeContext'
import { radius } from '../../theme/tokens'
import { leagueFor, nextLeague } from '../../data/leagues'
import { DEX_TOTAL } from '../../data/pokemon'
import { PokeballIcon } from '../ui/PokeballIcon'
import { formatMinutes } from '../../data/analytics'
import { openAvatarPicker } from '../../store/ui'
import { AppText } from '../ui/AppText'
import { LeagueBadge } from '../ui/LeagueBadge'
import { Avatar } from '../ui/Avatar'
import { PressableScale } from '../ui/PressableScale'
import { ShieldEmblem } from '../ui/ShieldEmblem'

// The trainer card: who you are first (picture and name), then where you stand this week: the shield
// of your league, the minutes behind it and how far the next one is. The picture is the trainer's own
// choice (Settings of the profile), never tied to the partner or companion.
export function ProfileCard({ username, since, avatarId, frame = null, partnerLine, minutes, bestWeek = 0, owned = 0 }) {
  const { c } = useTheme()
  const league = leagueFor(minutes)
  const next = nextLeague(minutes)
  const highest = leagueFor(Math.max(bestWeek, minutes)) // the best week on record, this one included
  return (
    <View style={[styles.card, { backgroundColor: c.surface, borderColor: c.lineStrong }]}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 16 }}>
        <PressableScale onPress={openAvatarPicker} label="Change profile picture" scaleTo={0.96}>
          <View>
            <Avatar id={avatarId} size={96} frame={frame} animated />
            <View style={[styles.edit, { backgroundColor: c.inverse, borderColor: c.surface }]}>
              <Ionicons name="pencil" size={13} color={c.onInverse} />
            </View>
          </View>
        </PressableScale>
        <View style={{ flex: 1, gap: 4 }}>
          <AppText role="hud" tone="ink3">
            Trainer
          </AppText>
          <AppText role="title" fit>
            @{username ?? 'trainer'}
          </AppText>
          <AppText role="caption" tone="ink2" fit>
            {partnerLine}
            {since ? ` · since ${since}` : ''}
          </AppText>
          <View style={[styles.owned, { backgroundColor: c.sunken }]} accessibilityLabel={`${owned} of ${DEX_TOTAL} Pokémon owned`}>
            <PokeballIcon size={14} color={c.ink2} />
            <AppText role="label" fit style={{ flexShrink: 1 }}>
              {owned}/{DEX_TOTAL} <AppText role="label" tone="ink2">owned</AppText>
            </AppText>
          </View>
        </View>
      </View>

      <View style={[styles.rule, { backgroundColor: c.line }]} />

      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 16 }}>
        <ShieldEmblem league={league} width={92} />
        <View style={{ flex: 1, gap: 6 }}>
          <AppText role="hud" tone="ink3">
            This week
          </AppText>
          <AppText role="heading" fit style={{ color: league.color }}>
            {league.name} league
          </AppText>
          <AppText role="stat" fit style={{ fontSize: 26, lineHeight: 30 }}>
            {formatMinutes(minutes)}
            <AppText role="bodyStrong" tone="ink2">
              {' '}focus
            </AppText>
          </AppText>
          <AppText role="label" tone="ink2" fit>
            {next ? `${next.remaining} min to ${next.league.name}` : 'Top league'}
          </AppText>
          <View style={{ height: 6, borderRadius: 3, backgroundColor: c.sunken, overflow: 'hidden', marginTop: 2 }}>
            <View style={{ width: `${(next ? next.progress : 1) * 100}%`, height: 6, backgroundColor: league.color }} />
          </View>
        </View>
      </View>

      <View style={[styles.rule, { backgroundColor: c.line }]} />

      <View style={{ flexDirection: 'row', gap: 12 }}>
        <View style={{ flex: 1, gap: 6 }}>
          <AppText role="hud" tone="ink3" fit>
            Current league
          </AppText>
          <LeagueBadge league={league} />
        </View>
        <View style={{ flex: 1, gap: 6 }}>
          <AppText role="hud" tone="ink3" fit>
            Highest reached
          </AppText>
          <LeagueBadge league={highest} />
        </View>
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  card: { borderRadius: radius.panel, borderWidth: StyleSheet.hairlineWidth, padding: 18, gap: 16 },
  // sized by its content (no fixed height), one line, never wider than the column: nothing spills or overlaps
  owned: { flexDirection: 'row', alignItems: 'center', gap: 6, alignSelf: 'flex-start', maxWidth: '100%', paddingVertical: 5, paddingHorizontal: 10, borderRadius: 10, marginTop: 4 },
  rule: { height: StyleSheet.hairlineWidth },
  edit: { position: 'absolute', right: -2, bottom: -2, width: 28, height: 28, borderRadius: 14, alignItems: 'center', justifyContent: 'center', borderWidth: 3 },
})
