import { useMemo, useState } from 'react'
import { StyleSheet, View, useWindowDimensions } from 'react-native'
import { Ionicons } from '@expo/vector-icons'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { usePokemon } from '../hooks/usePokemon'
import { useShallow } from 'zustand/react/shallow'
import { useGame, startTimer, pauseTimer, resetTimer, toggleRepeat, setMode, setCompanion, setModeMinutes, timerTotal } from '../store/game'
import { useUi, openChooser, openSettings } from '../store/ui'
import { megaStatus } from '../logic/rules'
import { MODES, MODE_LIMITS, XP_PER_LEVEL, species } from '../data/pokemon'
import { shortDate } from '../data/time'
import { DurationStepper } from '../components/focus/DurationStepper'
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
import { SessionGauge } from '../components/focus/SessionGauge'
import { FocusKeyHint } from '../components/focus/FocusKeyHint'
import { PokeballButton } from '../components/focus/PokeballButton'

// The mode tabs. A focus session parked while a break runs (logic/timer.js) shows its time on the Focus
// tab, so it is plain that nothing was lost and where to go to pick it up again.
const modeOptions = (parked) =>
  Object.entries(MODES).map(([key, m]) => ({ key, label: key === 'focus' && parked ? `${m.label} · ${formatClock(parked.left)}` : m.label }))

const today = () => shortDate(Date.now()).toUpperCase() // IST, like the rest of the day logic

function HabitatHeader({ top, streakDays, dexId, companionName, partnerName }) {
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
        <PokeballButton name={partnerName} />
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

// Re-renders when the session changes state, never as it counts: the digits, the ring and the gauge each follow the
// clock on their own (hooks/useCountdown.js useRemaining).
export function FocusScreen() {
  const insets = useSafeAreaInsets()
  const { height: screenH } = useWindowDimensions()
  const { timer, companion, settings, partner } = useGame(useShallow((g) => ({ timer: g.timer, companion: g.companion, settings: g.settings, partner: g.partner })))
  const mega = megaStatus(partner)
  const { attackKey, levelKey, reactKey } = useUi(useShallow((u) => ({ attackKey: u.attackKey, levelKey: u.levelKey, reactKey: u.reactKey })))
  const { line, stage, name, level, xpIntoLevel, streakDays, dailySessions, dailyGoal, nextDailyGoal, questReward, questClaimed, canMoveOn } = usePokemon()
  // A companion from the Pokédex takes the partner's place in the habitat (EXP still goes to the partner).
  const buddy = companion ? species(companion) : null
  const shown = buddy ?? { line, stage, name, type: line.type }
  const options = useMemo(() => modeOptions(timer.parked), [timer.parked])

  const total = timerTotal(timer)
  const fresh = !timer.running && timer.left === total
  // No scrolling: the controls keep their natural height and the habitat fills what's left.
  // Shorter phones get tighter spacing and smaller timer pieces so everything still fits.
  const compact = screenH < 780
  const gap = compact ? 12 : 18
  const [habitatH, setHabitatH] = useState(0)
  // The Pokémon follows the timer mode, never a separate flag: in a break (short or long, running or
  // not) it sleeps with its eyes closed; in focus it trains while the clock runs and wanders otherwise.
  const onBreak = timer.mode !== 'focus'
  const activity = onBreak ? 'resting' : timer.running ? 'training' : 'idle'
  // the length can be changed only before a session has started
  const adjustable = fresh
  const caption = adjustable ? (
    <DurationStepper mode={timer.mode} minutes={settings[MODE_LIMITS[timer.mode].key]} onChange={(n) => setModeMinutes(timer.mode, n)} />
  ) : onBreak ? (
    timer.running ? `${shown.name} is taking a nap` : MODES[timer.mode].caption
  ) : timer.running ? (
    `${shown.name} is training hard`
  ) : (
    `${Math.round(total / 60000)} min focus · paused`
  )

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
              reactKey={reactKey}
              activity={activity}
              gauge={fresh ? null : <SessionGauge timer={timer} total={total} />}
            >
              <HabitatHeader top={insets.top} streakDays={streakDays} dexId={shown.line.ids[shown.stage]} companionName={buddy?.name} partnerName={name} />
            </Habitat>
          </ThemeProvider>
        )}
      </View>

      <View style={{ paddingHorizontal: GUTTER, paddingTop: gap, paddingBottom: compact ? 10 : 16, gap }}>
        <Reveal index={0} style={{ gap: 10 }}>
          <View style={styles.nameRow}>
            <AppText role="name" fit style={{ flexShrink: 1 }}>
              {shown.name}
            </AppText>
            {/* the EXP bar belongs to the partner: with a companion out, say whose level this is */}
            <AppText role="hudLarge" tone="ink2" fit style={{ flexShrink: 1 }}>
              {buddy ? `EXP to ${name} · Lv${level}` : `Lv${level}`}
            </AppText>
          </View>
          <ExpBar value={xpIntoLevel / XP_PER_LEVEL} />
        </Reveal>

        {canMoveOn && (
          <Reveal index={1}>
            <Button title="Fully evolved · Choose next partner" icon="add" variant="secondary" onPress={openChooser} feedback="select" />
          </Reveal>
        )}

        {mega.capable && mega.atFinalForm && !mega.active && (
          <Reveal index={1}>
            <AppText role="caption" tone="ink2" style={{ textAlign: 'center' }}>
              {`${mega.name} awaits. It ${mega.kind.verb} on its own at Lv${mega.requiredLevel} · ${mega.expToGo} EXP to go`}
            </AppText>
          </Reveal>
        )}

        <Reveal index={1}>
          <DailyQuest sessions={dailySessions} goal={dailyGoal} nextGoal={nextDailyGoal} reward={questReward} claimed={questClaimed} compact={compact} />
        </Reveal>

        <Reveal index={2} style={{ gap }}>
          <Segmented label="Timer mode" options={options} value={timer.mode} onChange={setMode} disabled={timer.running} />
          <TimerDisplay timer={timer} caption={caption} size={compact ? 56 : 68} />
        </Reveal>

        <Reveal index={3}>
          <TimerControl
            compact={compact}
            state={timer.running ? 'running' : fresh ? 'idle' : 'paused'}
            timer={timer}
            total={total}
            onPrimary={timer.running ? pauseTimer : startTimer}
            onReset={resetTimer}
            repeat={!!timer.repeat}
            onRepeat={toggleRepeat}
          />
          <FocusKeyHint running={timer.running} />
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
