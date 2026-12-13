import { useState } from 'react'
import { Platform, ScrollView, StyleSheet, View } from 'react-native'
import { Ionicons } from '@expo/vector-icons'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { useGameState, setSound, setNotify, setDailyGoal, setAutoBreak, setLongBreakEvery, setAlarm, setAlarmOption, resetAll } from '../store/game'
import { GOAL_MIN, GOAL_MAX, LONG_BREAK_EVERY } from '../data/pokemon'
import { closeSettings } from '../store/ui'
import { previewAlarm } from '../services/alarm'
import { ALARM_VOLUMES, ALARM_RING_SECONDS, ALARM_TONES, formatRing } from '../logic/alarmSettings'
import { PET_SCALES } from '../logic/pet'
import { setPetScale } from '../services/petSize'
import { inDesktopShell } from '../services/desktopShell'
import { usePetScale } from '../hooks/usePetScale'
import { useTheme } from '../theme/ThemeContext'
import { AppText } from '../components/ui/AppText'
import { Button } from '../components/ui/Button'
import { PressableScale } from '../components/ui/PressableScale'
import { SectionLabel } from '../components/ui/SectionLabel'
import { Segmented } from '../components/ui/Segmented'
import { GUTTER } from '../components/ui/Screen'
import { GLASS, Card, Row, Toggle, Stepper } from '../components/settings/SettingsControls'
import { ComputerSettings } from '../components/settings/ComputerSettings'

// How the alarm rings: tone, loudness (index into ALARM_VOLUMES), vibration, ring length, gentle start, and a test.
// Dimmed and locked while the alarm itself is off.
function AlarmOptions({ settings }) {
  const off = !settings.alarm
  const vol = ALARM_VOLUMES.indexOf(settings.alarmVolume)
  const ring = ALARM_RING_SECONDS.indexOf(settings.alarmRingSec)
  // picking a tone plays a few seconds of it, so the choice is heard, not guessed
  const pickTone = (alarmTone) => {
    setAlarmOption({ alarmTone })
    previewAlarm({ ...settings, alarmTone })
  }
  return (
    <>
      <Card>
        <Row icon="musical-notes-outline" title="Alarm tone" detail={off ? 'Turn on Alarm to use this' : 'Plays in the app and with the screen off'} />
        <View style={{ paddingBottom: 14 }}>
          <Segmented label="Alarm tone" options={ALARM_TONES} value={settings.alarmTone} onChange={pickTone} disabled={off} />
        </View>
      </Card>
      <Card>
        <Row
          icon="volume-high-outline"
          title="Alarm volume"
          detail={off ? 'Turn on Alarm to use this' : 'In the app. In the background the phone’s alarm volume is used'}
          right={<Stepper value={vol} min={0} max={ALARM_VOLUMES.length - 1} format={(i) => `${Math.round(ALARM_VOLUMES[i] * 100)}%`} onChange={(i) => setAlarmOption({ alarmVolume: ALARM_VOLUMES[i] })} label="alarm volume" off={off} />}
        />
      </Card>
      <Card>
        <Row
          icon="phone-portrait-outline"
          title="Vibration"
          detail="Vibrate in a repeating pattern while it rings"
          right={<Toggle value={settings.alarmVibrate} onChange={(on) => setAlarmOption({ alarmVibrate: on })} label="Alarm vibration" off={off} />}
        />
      </Card>
      <Card>
        <Row
          icon="hourglass-outline"
          title="Ring for"
          detail="Stops by itself after this if you don’t"
          right={<Stepper value={ring} min={0} max={ALARM_RING_SECONDS.length - 1} format={(i) => formatRing(ALARM_RING_SECONDS[i])} onChange={(i) => setAlarmOption({ alarmRingSec: ALARM_RING_SECONDS[i] })} label="ring length" off={off} />}
        />
      </Card>
      <Card>
        <Row
          icon="trending-up"
          title="Gentle start"
          detail="Start quiet and get louder over 10 seconds"
          right={<Toggle value={settings.alarmRamp} onChange={(on) => setAlarmOption({ alarmRamp: on })} label="Gentle start" off={off} />}
        />
      </Card>
      <Card onPress={off ? undefined : () => previewAlarm(settings)} label="Test alarm">
        <Row icon="play-circle-outline" title="Test alarm" detail="Hear and feel it for a few seconds" right={<Ionicons name="play" size={18} color={off ? 'rgba(255,255,255,0.3)' : '#FFFFFF'} />} />
      </Card>
    </>
  )
}

// The partner taken out of its Poké Ball (components/pet): how big it is. Web and the desktop app only, where
// it roams. Kept on this screen (services/petSize.js); the pet resizes as you press.
function PetSettings() {
  const scale = usePetScale()
  const at = PET_SCALES.indexOf(scale)
  return (
    <View style={{ gap: 12 }}>
      <SectionLabel>{inDesktopShell() ? 'Desktop pet' : 'Roaming pet'}</SectionLabel>
      <Card>
        <Row
          icon="resize-outline"
          title="Size"
          detail="Your partner when it’s out of its Poké Ball · on this screen"
          right={<Stepper value={at} min={0} max={PET_SCALES.length - 1} format={(i) => `${Math.round(PET_SCALES[i] * 100)}%`} onChange={(i) => setPetScale(PET_SCALES[i])} label="pet size" />}
        />
      </Card>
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
              detail={`Sessions per day · pays ½ EXP per minute you focused that day · a change applies from tomorrow`}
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
              icon={settings.alarm ? 'alarm' : 'alarm-outline'}
              title="Alarm"
              detail="Rings when focus, a break or a long break ends, until you stop it"
              right={<Toggle value={settings.alarm} onChange={setAlarm} label="Alarm" />}
            />
          </Card>
          <AlarmOptions settings={settings} />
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

        <ComputerSettings />

        {Platform.OS === 'web' && <PetSettings />}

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
})
