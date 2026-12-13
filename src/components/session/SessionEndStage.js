import { useEffect, useRef, useState } from 'react'
import { Animated, Platform, Pressable, StyleSheet, View, useWindowDimensions } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { useShallow } from 'zustand/react/shallow'
import { useUi, clearEnding } from '../../store/ui'
import { useGame, setMode, startTimer, nextBreakMode } from '../../store/game'
import { useAccount } from '../../store/account'
import { usePokemon } from '../../hooks/usePokemon'
import { useReducedMotion } from '../../hooks/useReducedMotion'
import { useLayout } from '../../hooks/useLayout'
import { silenceEnding, dismissEnding } from '../../services/sessionEnd'
import { feedback } from '../../services/feedback'
import { species } from '../../data/pokemon'
import { ThemeProvider, useTheme } from '../../theme/ThemeContext'
import { motion, radius } from '../../theme/tokens'
import { formatClock } from '../focus/TimerDisplay'
import { AppText } from '../ui/AppText'
import { Button } from '../ui/Button'
import { Fireworks } from '../ui/Fireworks'
import { StageArena, ARENA_SHOW_MS } from './StageArena'
import { GoalAct } from './GoalAct'
import { TapHint } from './TapHint'
import { useEndingKeys, EndingKeyHints } from './EndingKeys'

const POINTER_WORD = Platform.OS === 'web' ? 'Click' : 'Tap'

const GOAL_ACT_AT = ARENA_SHOW_MS + 150 // once the attack and the victory dance have played out
const TEXT = {
  focus: { kicker: 'Session complete', title: 'Focus complete' },
  short: { kicker: 'Break over', title: 'Break is over', caption: 'Ready for the next round?' },
  long: { kicker: 'Long break over', title: 'Long break is over', caption: 'Rested up. Ready to focus again?' },
}

// Rises on its own clock: fades in and lifts 10 px.
function Rise({ delay, duration = 260, children, style }) {
  const v = useRef(new Animated.Value(0)).current
  useEffect(() => {
    Animated.timing(v, { toValue: 1, duration, delay, easing: motion.ease.out, useNativeDriver: true }).start()
  }, [v, delay, duration])
  return <Animated.View style={[style, { opacity: v, transform: [{ translateY: v.interpolate({ inputRange: [0, 1], outputRange: [10, 0] }) }] }]}>{children}</Animated.View>
}

function Chip({ text, strong }) {
  const { h } = useTheme()
  return (
    <View style={[styles.chip, { backgroundColor: strong ? h.accent : h.soft }]}>
      <AppText role="hud" style={{ color: strong ? '#FFFFFF' : h.accentInk }}>
        {text}
      </AppText>
    </View>
  )
}

function StageBody({ ending, shown, avatarId, frame, username }) {
  const insets = useSafeAreaInsets()
  const { height } = useWindowDimensions()
  // the whole window is the tap target; the content keeps the app's column width on wide screens
  const { contentWidth: width } = useLayout()
  const { c, h } = useTheme()
  const reduced = useReducedMotion()
  const ringing = useUi((s) => !!s.alarm)
  const music = useUi((s) => s.music)
  const timer = useGame((s) => s.timer)
  const [act, setAct] = useState('battle')
  const [arenaGone, setArenaGone] = useState(false)
  const enter = useRef(new Animated.Value(0)).current
  const leave = useRef(new Animated.Value(1)).current
  const handover = useRef(new Animated.Value(0)).current
  const closing = useRef(false)

  useEffect(() => {
    Animated.timing(enter, { toValue: 1, duration: 250, easing: motion.ease.out, useNativeDriver: true }).start()
    if (!ending.goal) return
    const t = setTimeout(() => {
      setAct('goal')
      // the arena dances on a loop: once it has faded out, take it away so the loop stops
      Animated.timing(handover, { toValue: 1, duration: 300, easing: motion.ease.inOut, useNativeDriver: true }).start(({ finished }) => finished && setArenaGone(true))
    }, GOAL_ACT_AT)
    return () => clearTimeout(t)
  }, [enter, handover, ending.goal])

  // One tap anywhere: the sound stops at once, then the stage leaves quickly (150 ms, ease-in).
  const close = () => {
    if (closing.current) return
    closing.current = true
    feedback.tap()
    silenceEnding()
    Animated.timing(leave, { toValue: 0, duration: 150, easing: motion.ease.in, useNativeDriver: true }).start(() => clearEnding())
  }

  const text = TEXT[ending.mode] ?? TEXT.focus
  const caption = ending.mode === 'focus' ? `${ending.minutes ?? ''} min of focus done. ${shown.name} earned its rest.` : text.caption
  const breakStarted = ending.mode === 'focus' && timer.running && timer.mode !== 'focus'
  const next = ending.mode === 'focus' ? nextBreakMode() : 'focus'
  const nextLabel = next !== 'focus' ? (next === 'long' ? 'Start long break' : 'Start break') : timer.parked ? `Resume focus · ${formatClock(timer.parked.left)}` : 'Start focus'
  const showNext = !breakStarted && !timer.running
  const start = (mode) => {
    dismissEnding()
    setMode(mode)
    startTimer()
  }
  const startNext = () => start(next)
  const hint = `${POINTER_WORD} anywhere to ${ringing ? 'stop the alarm' : music ? 'stop the song' : 'continue'}`
  // computer: Enter takes the main action (the highlighted button), Esc does what a click elsewhere does
  useEndingKeys(showNext ? startNext : close, close)
  const nextTitle = ending.mode === 'focus' ? (next === 'long' ? 'Long break' : 'Start break') : nextLabel
  const chips = [
    ending.xp ? { text: `+${ending.xp} EXP` } : null,
    ending.bonus ? { text: `Streak +${ending.bonus}` } : null,
    ending.questXp ? { text: `Daily goal +${ending.questXp}` } : null,
    ending.levelUp ? { text: `Lv${ending.levelUp}`, strong: true } : null,
  ].filter(Boolean)
  const arenaH = Math.max(240, Math.min(340, height * 0.38))

  return (
    <Animated.View
      style={[StyleSheet.absoluteFill, styles.root, { opacity: Animated.multiply(enter, leave) }]}
      accessibilityViewIsModal
    >
      <Pressable
        onPress={close}
        style={[StyleSheet.absoluteFill, { paddingTop: insets.top + 20, paddingBottom: insets.bottom + 20, alignItems: 'center' }]}
        accessibilityRole="button"
        accessibilityLabel={`${text.title}. ${caption}. ${hint}.`}
      >
        {act === 'goal' && !reduced && <Fireworks accent={h.accent} />}
        <View style={{ flex: 1, width }}>
        <View style={{ alignItems: 'center', gap: 10, paddingHorizontal: 20 }}>
          <Rise delay={80} duration={220}>
            <View style={[styles.kicker, { borderColor: h.accent }]}>
              <AppText role="hud" style={{ color: h.accentInk }}>
                {text.kicker}
              </AppText>
            </View>
          </Rise>
          <Rise delay={420} style={{ alignItems: 'center', gap: 4 }}>
            <AppText role="title" style={{ textAlign: 'center' }}>
              {text.title}
            </AppText>
            <AppText tone="ink2" style={{ textAlign: 'center' }}>
              {caption}
            </AppText>
          </Rise>
        </View>

        <View style={{ flex: 1, justifyContent: 'center' }}>
          <Animated.View style={{ height: arenaH, opacity: handover.interpolate({ inputRange: [0, 1], outputRange: [1, 0] }) }}>
            {/* stays mounted through the hand-over so it fades out rather than vanishing */}
            {!arenaGone && <StageArena line={shown.line} stage={shown.stage} width={width} height={arenaH} reduced={reduced} />}
          </Animated.View>
          {act === 'goal' && (
            <Animated.View style={[StyleSheet.absoluteFill, { alignItems: 'center', justifyContent: 'center', opacity: handover }]}>
              <GoalAct avatarId={avatarId} frame={frame} username={username} playing={music} reduced={reduced} />
            </Animated.View>
          )}
        </View>

        <View style={{ gap: 18, paddingHorizontal: 20 }}>
          {chips.length > 0 && (
            <View style={styles.chips}>
              {chips.map((ch, i) => (
                <Rise key={ch.text} delay={900 + i * 50} duration={220}>
                  <Chip text={ch.text} strong={ch.strong} />
                </Rise>
              ))}
            </View>
          )}
          <Rise delay={1100} duration={240}>
            {showNext ? (
              ending.mode === 'focus' ? (
                // after focus both breaks are offered; the one the cycle calls for is the primary
                <View style={styles.breaks}>
                  {[['short', 'Start break'], ['long', 'Long break']].map(([mode, title]) => (
                    <Button
                      key={mode}
                      title={title}
                      icon={mode === next ? 'play' : 'moon-outline'}
                      variant={mode === next ? 'primary' : 'secondary'}
                      size="large"
                      shape="rounded"
                      feedback="select"
                      containerStyle={{ flex: 1 }}
                      onPress={() => start(mode)}
                    />
                  ))}
                </View>
              ) : (
                <Button title={nextLabel} icon="play" size="large" shape="rounded" feedback="select" onPress={startNext} />
              )
            ) : breakStarted ? (
              <View style={[styles.started, { backgroundColor: c.surface, borderColor: c.lineStrong }]}>
                <AppText role="label" tone="ink2">
                  Your break has started
                </AppText>
              </View>
            ) : null}
          </Rise>
          <Rise delay={1300} duration={300}>
            <TapHint text={hint} icon={ringing ? 'alarm' : music ? 'musical-notes' : 'hand-left-outline'} shaking={ringing} reduced={reduced} />
          </Rise>
          <Rise delay={1450} duration={260}>
            <EndingKeyHints confirmLabel={showNext ? nextTitle : 'Continue'} backLabel={ringing ? 'Stop alarm' : music ? 'Stop song' : 'Close'} />
          </Rise>
        </View>
        </View>
      </Pressable>
    </Animated.View>
  )
}

const selectAvatar = (s) => s.settings.avatar
const selectFrame = (s) => s.settings.frame
const selectUsername = (s) => s.profile?.username

// The end of a focus session or a break, full-screen at the app root (App.js), replacing the old alarm card:
// the partner attacks centre-stage, what was earned rises in, and a single tap anywhere stops the alarm (or
// the daily-goal song) and closes it. Opened by store/game.js finishTimer via ui.showEnding.
export function SessionEndStage() {
  const ending = useUi((s) => s.ending)
  const { line, stage, name, spriteId } = usePokemon()
  const { companion, avatar, frame } = useGame(useShallow((g) => ({ companion: g.companion, avatar: selectAvatar(g), frame: selectFrame(g) })))
  const username = useAccount(selectUsername)
  if (!ending || !line) return null
  // what stands in the habitat stands on the stage: a companion out on display, otherwise the partner
  const buddy = companion ? species(companion) : null
  const shown = buddy ?? { line, stage, name, type: line.type }
  return (
    <ThemeProvider habitat={shown.type}>
      <StageBody key={ending.at} ending={ending} shown={shown} avatarId={avatar ?? spriteId} frame={frame} username={username} />
    </ThemeProvider>
  )
}

const styles = StyleSheet.create({
  breaks: { flexDirection: 'row', gap: 10 },
  root: { zIndex: 90, elevation: 90, backgroundColor: 'rgba(4, 6, 10, 0.92)' },
  kicker: { borderWidth: 1, borderRadius: radius.pill, paddingHorizontal: 12, paddingVertical: 6 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 8 },
  chip: { borderRadius: radius.pill, paddingHorizontal: 12, paddingVertical: 7 },
  started: { height: 56, borderRadius: 18, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
})
