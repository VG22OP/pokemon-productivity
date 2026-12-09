import { useMemo } from 'react'
import { ScrollView, StyleSheet, View } from 'react-native'
import { Ionicons } from '@expo/vector-icons'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { useGameState } from '../store/game'
import { useAccount, signOut } from '../store/account'
import { openSettings } from '../store/ui'
import { usePokemon } from '../hooks/usePokemon'
import { useStudyLog } from '../store/study'
import { computeAnalytics, formatMinutes, formatTotalTime, focusByHour } from '../data/analytics'
import { earnedLeagues, LEAGUES } from '../data/leagues'
import { ACHIEVEMENTS } from '../data/achievements'
import { FRAMES } from '../data/frames'
import { achievementStats, phasesFor, mergePhases, unlockedFrameIds } from '../logic/achievements'
import { STREAK_BONUS_CAP } from '../data/pokemon'
import { useTheme } from '../theme/ThemeContext'
import { radius } from '../theme/tokens'
import { AppText } from '../components/ui/AppText'
import { PressableScale } from '../components/ui/PressableScale'
import { Reveal } from '../components/ui/Reveal'
import { SectionLabel } from '../components/ui/SectionLabel'
import { GUTTER, SECTION_GAP } from '../components/ui/Screen'
import { ProfileCard } from '../components/profile/ProfileCard'
import { ShieldShelf } from '../components/profile/ShieldShelf'
import { FocusBars } from '../components/profile/FocusBars'
import { Heatmap } from '../components/profile/Heatmap'
import { FocusHours } from '../components/profile/FocusHours'
import { SignOutButton } from '../components/profile/SignOutButton'
import { FrameStrip } from '../components/profile/FrameStrip'
import { AchievementsSection } from '../components/profile/AchievementsSection'

function Panel({ children, style }) {
  const { c } = useTheme()
  return <View style={[{ borderRadius: radius.panel, backgroundColor: c.surface, borderWidth: StyleSheet.hairlineWidth, borderColor: c.lineStrong, padding: 16 }, style]}>{children}</View>
}

// Small uniform card: icon, a big value, its unit, and what it measures.
function StatCard({ icon, value, unit, label }) {
  const { c } = useTheme()
  return (
    <View style={[styles.stat, { backgroundColor: c.surface, borderColor: c.lineStrong }]} accessibilityLabel={`${label}: ${value} ${unit}`}>
      <View style={[styles.icon, { backgroundColor: c.sunken }]}>
        <Ionicons name={icon} size={17} color={c.ink} />
      </View>
      <View style={{ gap: 2 }}>
        <AppText role="stat" fit style={{ fontSize: 22, lineHeight: 26 }}>
          {value}
        </AppText>
        <AppText role="caption" tone="ink2" fit>
          {unit}
        </AppText>
      </View>
      <AppText role="hud" tone="ink3" fit>
        {label}
      </AppText>
    </View>
  )
}

// The streak gets the wide card: the flame and day count, the best run, the last seven days as dots,
// and what the streak is worth (the bonus EXP on full-length sessions, +1 per day up to +10).
function StreakCard({ days, best, week }) {
  const { c, h } = useTheme()
  const live = days > 0
  const bonus = Math.min(days, STREAK_BONUS_CAP)
  const active = week.filter((d) => d.minutes > 0).length
  return (
    <View style={[styles.streak, { backgroundColor: live ? h.soft : c.surface, borderColor: live ? 'transparent' : c.lineStrong }]} accessibilityLabel={`${days} day streak, best ${best}`}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
        <View style={[styles.flame, { backgroundColor: live ? h.accent : c.sunken }]}>
          <Ionicons name="flame" size={30} color={live ? '#FFFFFF' : c.ink3} />
        </View>
        <View style={{ flex: 1, gap: 2 }}>
          <AppText role="stat" fit>
            {days} day{days === 1 ? '' : 's'}
          </AppText>
          <AppText role="label" tone="ink2" fit>
            {live ? 'Current streak' : 'Finish a session to start one'}
          </AppText>
        </View>
        <View style={{ alignItems: 'flex-end', gap: 2 }}>
          <AppText role="hudLarge" tone="ink3">
            Best
          </AppText>
          <AppText role="heading">{best} days</AppText>
        </View>
      </View>
      {/* the week spans the card; the details sit on their own line below, so nothing runs off the edge */}
      <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
        {week.map((d, i) => (
          <View key={i} style={{ flex: 1, alignItems: 'center', gap: 4 }}>
            <View style={{ width: 24, height: 24, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: d.minutes > 0 ? h.accent : c.sunken, borderWidth: d.isToday ? 1.5 : 0, borderColor: c.ink }}>
              {d.minutes > 0 && <Ionicons name="checkmark" size={14} color="#FFFFFF" />}
            </View>
            <AppText role="caption" tone={d.isToday ? 'ink' : 'ink3'} fit>
              {d.label}
            </AppText>
          </View>
        ))}
      </View>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 12 }}>
        <AppText role="caption" tone="ink3" fit style={{ flexShrink: 1 }}>
          {active}/7 days this week
        </AppText>
        {live && bonus >= 2 ? (
          <AppText role="label" fit style={{ color: h.accentInk, flexShrink: 1 }}>
            {`+${bonus} EXP per session`}
          </AppText>
        ) : null}
      </View>
    </View>
  )
}

export function ProfileScreen() {
  const insets = useSafeAreaInsets()
  const { c, h } = useTheme()
  const game = useGameState()
  const { settings, dex } = game
  // achievements are measured on this phone's game record, the same one their saved phases come from
  const stats = useMemo(() => achievementStats(game), [game.log, game.dex, game.roster, game.partner, game.mastered]) // eslint-disable-line react-hooks/exhaustive-deps
  const phases = useMemo(() => mergePhases(game.achievements, phasesFor(stats)), [game.achievements, stats])
  const framesEarned = unlockedFrameIds(phases).length - 1
  const achievementsDone = ACHIEVEMENTS.filter((ach) => phases[ach.id] >= ach.phases.length).length
  const { profile } = useAccount()
  const { name, level, spriteId } = usePokemon()
  // one study log for every number on this screen: the server's sessions plus any not uploaded yet
  const { log, fromServer } = useStudyLog(useAccount((s) => s.user?.id))
  const a = useMemo(() => computeAnalytics(log), [log])
  const week = { minutes: a.thisWeek, fromServer }
  const hoursData = useMemo(() => focusByHour(log), [log])

  const since = profile?.createdAt ? new Date(profile.createdAt).toLocaleDateString('en-GB', { month: 'short', year: 'numeric' }) : null
  const delta =
    a.delta === null ? (a.thisWeek ? 'Your first tracked week' : 'Finish a session to start') : `${a.delta >= 0 ? '▲' : '▼'} ${Math.abs(a.delta)}% vs last week`

  return (
    <ScrollView contentContainerStyle={{ paddingHorizontal: GUTTER, paddingTop: insets.top + 12, paddingBottom: 32, gap: SECTION_GAP }} showsVerticalScrollIndicator={false}>
      <Reveal index={0} style={{ gap: 14 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          <AppText role="hud" tone="ink3">
            Profile
          </AppText>
          <PressableScale onPress={openSettings} label="Settings">
            <View style={[styles.round, { backgroundColor: c.surface, borderColor: c.lineStrong }]}>
              <Ionicons name="settings-outline" size={18} color={c.ink} />
            </View>
          </PressableScale>
        </View>
        <ProfileCard
          username={profile?.username}
          since={since}
          avatarId={settings.avatar ?? spriteId}
          frame={settings.frame}
          partnerLine={`${name} · Lv${level}`}
          minutes={week.minutes}
          bestWeek={a.bestWeek}
          owned={Object.keys(dex).length}
        />
      </Reveal>
      <Reveal index={1}>
        <Panel style={{ gap: 4 }}>
          <View style={{ gap: 4 }}>
            <AppText role="hud" tone="ink3">
              This week
            </AppText>
            <AppText role="timer" style={{ fontSize: 48, lineHeight: 52 }} fit>
              {formatMinutes(a.thisWeek)}
            </AppText>
            <AppText role="label" style={{ color: a.delta !== null && a.delta < 0 ? c.ink2 : h.accentInk }}>
              {delta}
            </AppText>
            <AppText role="hud" tone="ink2">
              {a.sessionsThisWeek} {a.sessionsThisWeek === 1 ? 'session' : 'sessions'} · {a.tasksThisWeek} {a.tasksThisWeek === 1 ? 'task' : 'tasks'} done
            </AppText>
          </View>
        </Panel>
      </Reveal>

      <Reveal index={2} style={{ gap: 12 }}>
        <SectionLabel right={`${earnedLeagues(Math.max(a.bestWeek, week.minutes)).length}/${LEAGUES.length} earned`}>Shields</SectionLabel>
        <Panel>
          <ShieldShelf bestWeek={a.bestWeek} thisWeek={week.minutes} />
        </Panel>
      </Reveal>

      <Reveal index={2} style={{ gap: 10 }}>
        <SectionLabel>Last 7 days</SectionLabel>
        <Panel>
          <FocusBars days={a.days} />
        </Panel>
      </Reveal>

      <Reveal index={3} style={{ gap: 10 }}>
        <SectionLabel>Insights</SectionLabel>
        <StreakCard days={a.streak.current} best={a.streak.best} week={a.days} />
        <FocusHours data={hoursData} />
        <View style={{ flexDirection: 'row', gap: 10 }}>
          <StatCard icon="stats-chart-outline" value={formatMinutes(a.weeklyAverage)} unit="a day" label="Weekly average" />
          <StatCard icon="flame" value={String(a.streak.current)} unit={a.streak.current === 1 ? 'day in a row' : 'days in a row'} label="Current streak" />
          <StatCard icon="time-outline" value={formatTotalTime(a.totalMinutes)} unit="all time" label="Total focus" />
        </View>
      </Reveal>

      <Reveal index={4} style={{ gap: 10 }}>
        <SectionLabel right={`${a.heatmap.activeDays} active days`}>Consistency</SectionLabel>
        <Panel>
          <Heatmap heatmap={a.heatmap} />
        </Panel>
      </Reveal>

      <Reveal index={5} style={{ gap: 12 }}>
        <SectionLabel right={`${framesEarned}/${FRAMES.length - 1} earned`}>Frames</SectionLabel>
        <FrameStrip avatarId={settings.avatar ?? spriteId} equipped={settings.frame} phases={phases} />
      </Reveal>

      <Reveal index={6} style={{ gap: 12 }}>
        <SectionLabel right={`${achievementsDone}/${ACHIEVEMENTS.length} complete`}>Achievements</SectionLabel>
        <AchievementsSection stats={stats} phases={phases} wearing={settings.frame} />
      </Reveal>

      <Reveal index={7}>
        <SignOutButton onPress={signOut} />
      </Reveal>
    </ScrollView>
  )
}

const styles = StyleSheet.create({
  stat: { flex: 1, borderRadius: radius.panel, borderWidth: StyleSheet.hairlineWidth, padding: 12, gap: 12, minHeight: 138, justifyContent: 'space-between' },
  streak: { borderRadius: radius.panel, borderWidth: StyleSheet.hairlineWidth, padding: 16, gap: 16 },
  flame: { width: 56, height: 56, borderRadius: 28, alignItems: 'center', justifyContent: 'center' },
  insight: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 56, paddingVertical: 10 },
  icon: { width: 32, height: 32, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  round: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center', borderWidth: 1 },
})
