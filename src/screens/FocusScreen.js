import { useEffect, useState } from 'react'
import { StyleSheet, View, useWindowDimensions } from 'react-native'
import { Ionicons } from '@expo/vector-icons'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { usePokemon } from '../hooks/usePokemon'
import { useGameState, startTimer, pauseTimer, resetTimer, setMode, setCompanion } from '../store/game'
import { useUi, openChooser, openSettings } from '../store/ui'
import { MODES, XP_PER_LEVEL, species } from '../data/pokemon'
import { dexNumber } from '../data/sprites'
import { ThemeProvider, useTheme } from '../theme/ThemeContext'
import { AppText } from '../components/ui/AppText'
import { Button } from '../components/ui/Button'
import { ExpBar } from '../components/ui/ExpBar'
import { PressableScale } from '../components/ui/PressableScale'
import { Reveal } from '../components/ui/Reveal'
import { GUTTER } from '../components/ui/Screen'
import { Segmented } from '../components/ui/Segmented'
import { Habitat } from '../components/pokemon/Habitat'
import { TimerDisplay, formatClock } from '../components/focus/TimerDisplay'
import { DailyQuest } from '../components/focus/DailyQuest'
import { TimerControl } from '../components/focus/TimerControl'

const MODE_OPTIONS = Object.entries(MODES).map(([key, m]) => ({ key, label: m.label }))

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

function HabitatHeader({ top, streakDays, dexId, companionName }) {
  const { c, h } = useTheme()
  return (
    <View style={[styles.header, { top: top + 8 }]}>
      <View style={{ gap: 4, flexShrink: 1 }}>
        <AppText role="hud" tone="ink2">
          {today()}
        </AppText>
        {companionName ? (
          // a companion is out: one tap sends it back and brings the partner home
          <PressableScale onPress={() => setCompanion(null)} label={`Send ${companionName} back to the Pokédex`} scaleTo={0.94}>
            <View style={[styles.pill, { backgroundColor: c.surface, height: 28, paddingHorizontal: 10 }]}>
              <AppText role="hud" tone="ink2" fit>
                With {companionName}
              </AppText>
              <Ionicons name="close" size={14} color={c.ink3} />
            </View>
          </PressableScale>
        ) : (
          <AppText role="hud" tone="ink3">
            {dexNumber(dexId)}
          </AppText>
        )}
      </View>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <View style={[styles.pill, { backgroundColor: c.surface }]} accessibilityLabel={`${streakDays} day streak`}>
          <Ionicons name="flame" size={15} color={streakDays ? h.accent : c.ink3} />
          <AppText role="label" tone={streakDays ? 'ink' : 'ink3'}>
            {streakDays}
          </AppText>
        </View>
        <PressableScale onPress={openSettings} label="Settings">
          <View style={[styles.round, { backgroundColor: c.surface }]}>
            <Ionicons name="settings-outline" size={18} color={c.ink} />
          </View>
        </PressableScale>
      </View>
    </View>
  )
}

export function FocusScreen() {
  const insets = useSafeAreaInsets()
  const { height: screenH } = useWindowDimensions()
  const { timer, companion } = useGameState()
  const { attackKey, levelKey } = useUi()
  const { line, stage, name, level, xpIntoLevel, streakDays, dailySessions, questClaimed, isMastered } = usePokemon()
  // A companion from the Pokédex takes the partner's place in the habitat (EXP still goes to the partner).
  const buddy = companion ? species(companion) : null
  const shown = buddy ?? { line, stage, name, type: line.type }
  const now = useNow(timer.running)

  const total = MODES[timer.mode].minutes * 60000
  const remaining = timer.running ? Math.max(0, timer.endsAt - now) : timer.left
  const fresh = !timer.running && remaining === total
  // No scrolling: the controls keep their natural height and the habitat fills what's left.
  // Shorter phones get tighter spacing and smaller timer pieces so everything still fits.
  const compact = screenH < 780
  const gap = compact ? 12 : 18
  const [habitatH, setHabitatH] = useState(0)
  // while the clock runs the partner trains (focus) or naps (break)
  const activity = !timer.running ? 'idle' : timer.mode === 'focus' ? 'training' : 'resting'
  const caption =
    activity === 'training' ? `${shown.name} is training hard` : activity === 'resting' ? `${shown.name} is taking a nap` : MODES[timer.mode].caption

  return (
    <View style={{ flex: 1 }}>
      <View style={{ flex: 1 }} onLayout={(e) => setHabitatH(Math.round(e.nativeEvent.layout.height))}>
        {habitatH > 0 && (
          <ThemeProvider habitat={shown.type}>
            <Habitat
              key={shown.line.ids[shown.stage]}
              line={shown.line}
              stage={shown.stage}
              height={habitatH}
              topClear={insets.top + 56}
              attackKey={attackKey}
              levelKey={buddy ? undefined : levelKey}
              activity={activity}
              session={fresh ? null : { remaining, total, label: formatClock(remaining) }}
            >
              <HabitatHeader top={insets.top} streakDays={streakDays} dexId={shown.line.ids[shown.stage]} companionName={buddy?.name} />
            </Habitat>
          </ThemeProvider>
        )}
      </View>

      <View style={{ paddingHorizontal: GUTTER, paddingTop: gap, paddingBottom: compact ? 10 : 16, gap }}>
        <Reveal index={0} style={{ gap: 10 }}>
          <View style={styles.nameRow}>
            <AppText role="name" fit style={{ flexShrink: 1 }}>
              {name}
            </AppText>
            <AppText role="hudLarge" tone="ink2">
              Lv{level}
            </AppText>
          </View>
          <ExpBar value={xpIntoLevel / XP_PER_LEVEL} />
        </Reveal>

        {isMastered && (
          <Reveal index={1}>
            <Button title="Fully raised · Choose next partner" icon="add" variant="secondary" onPress={openChooser} feedback="select" />
          </Reveal>
        )}

        <Reveal index={1}>
          <DailyQuest sessions={dailySessions} claimed={questClaimed} compact={compact} />
        </Reveal>

        <Reveal index={2} style={{ gap }}>
          <Segmented label="Timer mode" options={MODE_OPTIONS} value={timer.mode} onChange={setMode} disabled={timer.running} />
          <TimerDisplay remainingMs={remaining} caption={caption} size={compact ? 56 : 68} />
        </Reveal>

        <Reveal index={3}>
          <TimerControl
            compact={compact}
            state={timer.running ? 'running' : fresh ? 'idle' : 'paused'}
            progress={1 - remaining / total}
            onPrimary={timer.running ? pauseTimer : startTimer}
            onReset={resetTimer}
          />
        </Reveal>
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  header: { position: 'absolute', left: GUTTER, right: GUTTER, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', zIndex: 2 },
  pill: { flexDirection: 'row', alignItems: 'center', gap: 6, height: 36, paddingHorizontal: 12, borderRadius: 18 },
  round: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  nameRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', gap: 12 },
})
