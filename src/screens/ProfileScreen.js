import { useMemo } from 'react'
import { ScrollView, StyleSheet, View } from 'react-native'
import { Ionicons } from '@expo/vector-icons'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { useGameState } from '../store/game'
import { useAccount, signOut } from '../store/account'
import { openSettings } from '../store/ui'
import { usePokemon } from '../hooks/usePokemon'
import { computeAnalytics, formatMinutes } from '../data/analytics'
import { useTheme } from '../theme/ThemeContext'
import { radius } from '../theme/tokens'
import { AppText } from '../components/ui/AppText'
import { PressableScale } from '../components/ui/PressableScale'
import { Reveal } from '../components/ui/Reveal'
import { SectionLabel } from '../components/ui/SectionLabel'
import { GUTTER, SECTION_GAP } from '../components/ui/Screen'
import { PokemonSprite } from '../components/pokemon/PokemonSprite'
import { FocusBars } from '../components/profile/FocusBars'
import { ActivityGrid } from '../components/profile/ActivityGrid'

function Panel({ children, style }) {
  const { c } = useTheme()
  return <View style={[{ borderRadius: radius.panel, backgroundColor: c.surface, borderWidth: StyleSheet.hairlineWidth, borderColor: c.lineStrong, padding: 16 }, style]}>{children}</View>
}

function Insight({ icon, title, value, last }) {
  const { c } = useTheme()
  return (
    <View style={[styles.insight, { borderBottomColor: c.line, borderBottomWidth: last ? 0 : StyleSheet.hairlineWidth }]}>
      <View style={[styles.icon, { backgroundColor: c.sunken }]}>
        <Ionicons name={icon} size={17} color={c.ink} />
      </View>
      <AppText role="label" tone="ink2" fit style={{ flex: 1 }}>
        {title}
      </AppText>
      <AppText role="bodyStrong" style={{ flexShrink: 1, textAlign: 'right' }}>
        {value}
      </AppText>
    </View>
  )
}

function LinkRow({ icon, title, detail, onPress, tone, last }) {
  const { c } = useTheme()
  return (
    <PressableScale onPress={onPress} label={title} scaleTo={0.98}>
      <View style={[styles.insight, { borderBottomColor: c.line, borderBottomWidth: last ? 0 : StyleSheet.hairlineWidth }]}>
        <View style={[styles.icon, { backgroundColor: c.sunken }]}>
          <Ionicons name={icon} size={17} color={tone === 'danger' ? c.danger : c.ink} />
        </View>
        <AppText role="bodyStrong" tone={tone ?? 'ink'} style={{ flex: 1 }}>
          {title}
        </AppText>
        {detail ? (
          <AppText role="hud" tone="ink3">
            {detail}
          </AppText>
        ) : null}
        <Ionicons name="chevron-forward" size={18} color={c.ink3} />
      </View>
    </PressableScale>
  )
}

export function ProfileScreen() {
  const insets = useSafeAreaInsets()
  const { c, h } = useTheme()
  const { log, streak } = useGameState()
  const { profile } = useAccount()
  const { name, level, spriteId, streakDays } = usePokemon()
  const a = useMemo(() => computeAnalytics(log), [log])

  const since = profile?.createdAt ? new Date(profile.createdAt).toLocaleDateString('en-GB', { month: 'short', year: 'numeric' }) : null
  const delta =
    a.delta === null ? (a.thisWeek ? 'Your first tracked week' : 'Finish a session to start') : `${a.delta >= 0 ? '▲' : '▼'} ${Math.abs(a.delta)}% vs last week`

  return (
    <ScrollView contentContainerStyle={{ paddingHorizontal: GUTTER, paddingTop: insets.top + 16, paddingBottom: 32, gap: SECTION_GAP }} showsVerticalScrollIndicator={false}>
      <Reveal index={0} style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
        <View style={{ width: 64, height: 64, borderRadius: 32, backgroundColor: h.disc, alignItems: 'center', justifyContent: 'center' }}>
          {spriteId ? <PokemonSprite id={spriteId} fit={44} maxScale={1.2} centered /> : null}
        </View>
        <View style={{ flex: 1, gap: 2 }}>
          <AppText role="name" fit>
            @{profile?.username ?? 'trainer'}
          </AppText>
          <AppText role="caption" tone="ink3" fit>
            {name} · Lv{level}
            {since ? ` · since ${since}` : ''}
          </AppText>
        </View>
        <PressableScale onPress={openSettings} label="Settings">
          <View style={[styles.round, { backgroundColor: c.surface, borderColor: c.lineStrong }]}>
            <Ionicons name="settings-outline" size={18} color={c.ink} />
          </View>
        </PressableScale>
      </Reveal>

      <Reveal index={1}>
        <Panel style={{ gap: 4 }}>
          <AppText role="hud" tone="ink3">
            This week
          </AppText>
          <AppText role="timer" style={{ fontSize: 48, lineHeight: 52 }} fit>
            {formatMinutes(a.thisWeek)}
          </AppText>
          <AppText role="label" style={{ color: a.delta !== null && a.delta < 0 ? c.ink2 : h.accentInk }}>
            {delta}
          </AppText>
          <AppText role="caption" tone="ink3">
            {a.sessionsThisWeek} sessions · {a.tasksThisWeek} tasks done
          </AppText>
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
        <Panel style={{ paddingVertical: 4 }}>
          <Insight icon="sunny-outline" title="Best time to focus" value={a.bestTime ? `${a.bestTime.label} · ${a.bestTime.share}%` : 'Needs 3 sessions'} />
          <Insight icon="checkmark-done-outline" title="Finished · 30 days" value={a.completion === null ? 'Needs 3 sessions' : `${a.completion}%`} />
          <Insight icon="flame-outline" title="Streak" value={`${streakDays} days · best ${streak.best}`} />
          <Insight icon="time-outline" title="Total focus" value={formatMinutes(a.totalMinutes)} last />
        </Panel>
      </Reveal>

      <Reveal index={4} style={{ gap: 10 }}>
        <SectionLabel right={`${a.activeDays}/28 days`}>Consistency</SectionLabel>
        <Panel>
          <ActivityGrid grid={a.grid} />
        </Panel>
      </Reveal>

      <Reveal index={5}>
        <Panel style={{ paddingVertical: 4 }}>
          <LinkRow icon="log-out-outline" title="Sign out" tone="danger" onPress={signOut} last />
        </Panel>
      </Reveal>
    </ScrollView>
  )
}

const styles = StyleSheet.create({
  insight: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 56, paddingVertical: 10 },
  icon: { width: 32, height: 32, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  round: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center', borderWidth: 1 },
})
