import { useState } from 'react'
import { ScrollView, StyleSheet, Switch, View } from 'react-native'
import { Ionicons } from '@expo/vector-icons'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { useGameState, setSound, setNotify, setDailyGoal, setAutoBreak, setLongBreakEvery, resetAll } from '../store/game'
import { GOAL_MIN, GOAL_MAX, LONG_BREAK_EVERY, XP_QUEST } from '../data/pokemon'
import { closeSettings } from '../store/ui'
import { useTheme } from '../theme/ThemeContext'
import { feedback } from '../services/feedback'
import { AppText } from '../components/ui/AppText'
import { Button } from '../components/ui/Button'
import { PressableScale } from '../components/ui/PressableScale'
import { SectionLabel } from '../components/ui/SectionLabel'
import { GUTTER } from '../components/ui/Screen'

// Raised surfaces: a faint light wash with a light rim and a thick dark ledge underneath, so every card and
// control reads like a physical key standing off the dark page. (No blur or gradients: they are costly.)
const GLASS = { fill: 'rgba(255, 255, 255, 0.07)', edge: 'rgba(255, 255, 255, 0.12)', ledge: 'rgba(0, 0, 0, 0.55)', tile: 'rgba(255, 255, 255, 0.1)' }

// One setting = one card, so consecutive settings sit apart with a clear gap.
function Card({ children, onPress, label }) {
  const body = (
    <View style={styles.card}>
      {children}
    </View>
  )
  return onPress ? (
    <PressableScale onPress={onPress} label={label} scaleTo={0.98}>
      {body}
    </PressableScale>
  ) : (
    body
  )
}

// Icon tile + label + optional detail, with a control on the right.
function Row({ icon, tint, title, detail, right }) {
  const { c } = useTheme()
  return (
    <View style={styles.row}>
      <View style={[styles.icon, tint ? { backgroundColor: tint, borderColor: 'transparent' } : null]}>
        <Ionicons name={icon} size={18} color={tint ? '#FFFFFF' : c.ink} />
      </View>
      <View style={{ flex: 1, gap: 2 }}>
        <AppText role="bodyStrong" fit>
          {title}
        </AppText>
        {detail ? (
          <AppText role="caption" tone="ink2">
            {detail}
          </AppText>
        ) : null}
      </View>
      {right}
    </View>
  )
}

function Toggle({ value, onChange, label }) {
  const { c, h } = useTheme()
  return (
    <Switch
      value={value}
      onValueChange={(on) => {
        feedback.tap()
        onChange(on)
      }}
      trackColor={{ true: h.accent, false: c.sunken }}
      thumbColor="#FFFFFF"
      ios_backgroundColor={c.sunken}
      accessibilityLabel={label}
    />
  )
}

// − 4 +: a small glass stepper for a whole number between min and max.
function Stepper({ value, min, max, onChange, label, off }) {
  const { c } = useTheme()
  const step = (by) => () => {
    const next = Math.min(max, Math.max(min, value + by))
    if (next !== value) {
      feedback.tap()
      onChange(next)
    }
  }
  const btn = (icon, by, disabled, name) => (
    <PressableScale onPress={step(by)} disabled={disabled || off} label={name} feedback={null}>
      <View style={[styles.stepBtn, { opacity: disabled ? 0.35 : 1 }]}>
        <Ionicons name={icon} size={18} color={c.ink} />
      </View>
    </PressableScale>
  )
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, opacity: off ? 0.4 : 1 }} accessibilityLabel={`${label}: ${value}`} accessibilityState={{ disabled: !!off }}>
      {btn('remove', -1, value <= min, `Lower ${label}`)}
      <AppText role="bodyStrong" style={{ minWidth: 22, textAlign: 'center', fontVariant: ['tabular-nums'] }}>
        {value}
      </AppText>
      {btn('add', 1, value >= max, `Raise ${label}`)}
    </View>
  )
}

// Development builds only: required inside the guard so Metro drops the module from release bundles.
const TestingPanel = __DEV__ ? require('../components/dev/TestingPanel').TestingPanel : null

export function SettingsScreen() {
  const insets = useSafeAreaInsets()
  const { c } = useTheme()
  const { settings } = useGameState()
  const [confirming, setConfirming] = useState(false)

  return (
    <View style={{ flex: 1, backgroundColor: c.bg }}>
      <View style={[styles.top, { paddingTop: insets.top + 8 }]}>
        <PressableScale onPress={closeSettings} label="Back">
          <View style={styles.back}>
            <Ionicons name="chevron-back" size={20} color={c.ink} />
          </View>
        </PressableScale>
        <AppText role="title">Settings</AppText>
      </View>

      <ScrollView contentContainerStyle={{ paddingHorizontal: GUTTER, paddingTop: 8, paddingBottom: insets.bottom + 32, gap: 26 }} showsVerticalScrollIndicator={false}>
        <View style={{ gap: 12 }}>
          <SectionLabel>Focus</SectionLabel>
          <Card>
            <Row
              icon="flag-outline"
              title="Daily goal"
              detail={`Sessions per day · +${XP_QUEST} EXP when reached`}
              right={<Stepper value={settings.dailyGoal} min={GOAL_MIN} max={GOAL_MAX} onChange={setDailyGoal} label="daily goal" />}
            />
          </Card>
          <Card>
            <Row
              icon="cafe-outline"
              title="Auto break"
              detail="Start a break by itself when a focus session ends"
              right={<Toggle value={settings.autoBreak} onChange={setAutoBreak} label="Auto break" />}
            />
          </Card>
          <Card>
            <Row
              icon="repeat"
              title="Long break every"
              detail={settings.autoBreak ? `Every ${settings.longBreakEvery}${suffix(settings.longBreakEvery)} session is followed by a long break` : 'Turn on Auto break to use this'}
              right={<Stepper value={settings.longBreakEvery} min={LONG_BREAK_EVERY.min} max={LONG_BREAK_EVERY.max} onChange={setLongBreakEvery} label="long break interval" off={!settings.autoBreak} />}
            />
          </Card>
          <Card>
            <Row
              icon={settings.notify ? 'notifications' : 'notifications-off'}
              title="Session alerts"
              detail="A notification when a session ends in the background"
              right={<Toggle value={settings.notify} onChange={setNotify} label="Session alerts" />}
            />
          </Card>
        </View>

        <View style={{ gap: 12 }}>
          <SectionLabel>Feedback</SectionLabel>
          <Card>
            <Row
              icon={settings.sound ? 'volume-high' : 'volume-mute'}
              title="Sound"
              detail="Cries, rewards and evolution music"
              right={<Toggle value={settings.sound} onChange={setSound} label="Sound" />}
            />
          </Card>
        </View>

        <View style={{ gap: 12 }}>
          <SectionLabel>Data</SectionLabel>
          <Card onPress={confirming ? undefined : () => setConfirming(true)} label="Reset app">
            <Row
              icon="refresh"
              tint={c.danger}
              title="Reset app"
              detail="Erase your partner, Pokédex, tasks and streak everywhere"
              right={confirming ? null : <Ionicons name="chevron-forward" size={18} color={c.ink3} />}
            />
            {confirming && (
              <View style={{ paddingBottom: 14, gap: 12 }}>
                <AppText tone="ink2">
                  Your progress will be erased on this phone and from your cloud save, and you’ll choose a new partner. Your account, friends and
                  leaderboard minutes stay. This can’t be undone.
                </AppText>
                <View style={{ flexDirection: 'row', gap: 12 }}>
                  <Button title="Cancel" variant="secondary" onPress={() => setConfirming(false)} containerStyle={{ flex: 1 }} />
                  <Button title="Erase" variant="danger" onPress={resetAll} containerStyle={{ flex: 1 }} feedback="locked" />
                </View>
              </View>
            )}
          </Card>
        </View>

        {TestingPanel && <TestingPanel />}

        <AppText role="hud" tone="ink3" style={{ textAlign: 'center' }}>
          PokeFocus 1.0
        </AppText>
      </ScrollView>
    </View>
  )
}

const suffix = (n) => (n === 2 ? 'nd' : n === 3 ? 'rd' : 'th')

const styles = StyleSheet.create({
  top: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: GUTTER, paddingBottom: 16 },
  back: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center', backgroundColor: GLASS.fill, borderWidth: 1, borderColor: GLASS.edge },
  card: { borderRadius: 22, backgroundColor: GLASS.fill, borderWidth: 1, borderColor: GLASS.edge, borderBottomWidth: 5, borderBottomColor: GLASS.ledge, paddingHorizontal: 16, shadowColor: '#000', shadowOpacity: 0.35, shadowRadius: 6, shadowOffset: { width: 0, height: 4 }, elevation: 3 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 68, paddingVertical: 14 },
  icon: { width: 36, height: 36, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: GLASS.tile, borderWidth: 1, borderColor: GLASS.edge, borderBottomWidth: 3, borderBottomColor: GLASS.ledge },
  stepBtn: { width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center', backgroundColor: GLASS.tile, borderWidth: 1, borderColor: GLASS.edge, borderBottomWidth: 3, borderBottomColor: GLASS.ledge },
})
