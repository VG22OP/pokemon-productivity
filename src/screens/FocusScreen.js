import { useEffect, useState } from 'react'
import { StyleSheet, View } from 'react-native'
import { Ionicons } from '@expo/vector-icons'
import { usePokemon } from '../hooks/usePokemon'
import { useGameState, startTimer, pauseTimer, resetTimer, setMode, setSubject } from '../store/game'
import { useUi } from '../store/ui'
import { MODES, SUBJECTS, XP_PER_LEVEL } from '../data/pokemon'
import { useTheme } from '../theme/ThemeContext'
import { AppText } from '../components/ui/AppText'
import { Button, IconButton } from '../components/ui/Button'
import { ExpBar } from '../components/ui/ExpBar'
import { Reveal } from '../components/ui/Reveal'
import { Screen } from '../components/ui/Screen'
import { Segmented } from '../components/ui/Segmented'
import { Plate } from '../components/pokemon/Plate'
import { TimerDisplay } from '../components/focus/TimerDisplay'
import { DailyQuest } from '../components/focus/DailyQuest'

const MODE_OPTIONS = Object.entries(MODES).map(([key, m]) => ({ key, label: m.label }))
const SUBJECT_OPTIONS = SUBJECTS.map((s) => ({ key: s.key, label: s.short }))

// Re-render a few times a second only while the timer is running.
function useNow(active) {
  const [now, setNow] = useState(Date.now())
  useEffect(() => {
    if (!active) return
    const id = setInterval(() => setNow(Date.now()), 250)
    return () => clearInterval(id)
  }, [active])
  return now
}

const today = () => new Date().toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' })

export function FocusScreen() {
  const { c, h } = useTheme()
  const { timer } = useGameState()
  const { attackKey, levelKey } = useUi()
  const { line, stage, name, level, xpIntoLevel, streakDays, dailySessions, questClaimed } = usePokemon()
  const now = useNow(timer.running)

  const total = MODES[timer.mode].minutes * 60000
  const remaining = timer.running ? Math.max(0, timer.endsAt - now) : timer.left
  const fresh = !timer.running && remaining === total
  const subject = SUBJECTS.find((s) => s.key === timer.subject)
  const caption = timer.mode === 'focus' ? `${MODES.focus.caption} · ${subject.label}` : MODES[timer.mode].caption

  return (
    <Screen>
      <Reveal index={0} style={styles.header}>
        <AppText role="hud" tone="ink3">
          {today()}
        </AppText>
        <View style={styles.streak} accessibilityLabel={`${streakDays} day streak`}>
          <Ionicons name="flame" size={15} color={streakDays ? h.accent : c.ink3} />
          <AppText role="label" tone={streakDays ? 'ink' : 'ink3'}>
            {streakDays} day streak
          </AppText>
        </View>
      </Reveal>

      <Reveal index={1} style={{ gap: 16 }}>
        <Plate line={line} stage={stage} size={260} attackKey={attackKey} levelKey={levelKey} />
        <View style={{ gap: 10 }}>
          <View style={styles.nameRow}>
            <AppText role="name" fit style={{ flexShrink: 1 }}>
              {name}
            </AppText>
            <AppText role="hudLarge" tone="ink2">
              Lv{level}
            </AppText>
          </View>
          <ExpBar value={xpIntoLevel / XP_PER_LEVEL} />
        </View>
      </Reveal>

      <Reveal index={2}>
        <DailyQuest sessions={dailySessions} claimed={questClaimed} />
      </Reveal>

      <Reveal index={3} style={{ gap: 24 }}>
        <Segmented label="Timer mode" options={MODE_OPTIONS} value={timer.mode} onChange={setMode} disabled={timer.running} />
        <TimerDisplay remainingMs={remaining} totalMs={total} caption={caption} />
        {timer.mode === 'focus' && (
          <Segmented label="Subject" options={SUBJECT_OPTIONS} value={timer.subject} onChange={setSubject} disabled={timer.running} />
        )}
      </Reveal>

      <Reveal index={4} style={styles.actions}>
        {!fresh && <IconButton icon="refresh" label="Reset timer" onPress={resetTimer} />}
        <View style={{ flex: 1 }}>
          {timer.running ? (
            <Button title="Pause" icon="pause" size="large" variant="secondary" onPress={pauseTimer} />
          ) : (
            <Button title={fresh ? 'Start focus' : 'Resume'} icon="play" size="large" onPress={startTimer} feedback="select" />
          )}
        </View>
      </Reveal>
    </Screen>
  )
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', minHeight: 28 },
  streak: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  nameRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', gap: 12 },
  actions: { flexDirection: 'row', gap: 12, alignItems: 'center' },
})
