import { useState } from 'react'
import { ScrollView, StyleSheet, Switch, View } from 'react-native'
import { Ionicons } from '@expo/vector-icons'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { useGameState, setSound, resetAll } from '../store/game'
import { closeSettings } from '../store/ui'
import { useTheme } from '../theme/ThemeContext'
import { radius } from '../theme/tokens'
import { feedback } from '../services/feedback'
import { AppText } from '../components/ui/AppText'
import { Button } from '../components/ui/Button'
import { PressableScale } from '../components/ui/PressableScale'
import { SectionLabel } from '../components/ui/SectionLabel'
import { GUTTER } from '../components/ui/Screen'

// Icon tile + label + optional detail, with a control on the right.
function Row({ icon, tint, title, detail, right, onPress, last }) {
  const { c } = useTheme()
  const body = (
    <View style={[styles.row, { borderBottomColor: c.line, borderBottomWidth: last ? 0 : StyleSheet.hairlineWidth }]}>
      <View style={[styles.icon, { backgroundColor: tint ?? c.sunken }]}>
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
  return onPress ? (
    <PressableScale onPress={onPress} label={title} scaleTo={0.98}>
      {body}
    </PressableScale>
  ) : (
    body
  )
}

function Group({ children }) {
  const { c } = useTheme()
  return <View style={{ borderRadius: radius.panel, backgroundColor: c.surface, borderWidth: StyleSheet.hairlineWidth, borderColor: c.lineStrong, paddingHorizontal: 14 }}>{children}</View>
}

export function SettingsScreen() {
  const insets = useSafeAreaInsets()
  const { c, h } = useTheme()
  const { settings } = useGameState()
  const [confirming, setConfirming] = useState(false)

  return (
    <View style={{ flex: 1, backgroundColor: c.bg }}>
      <View style={[styles.top, { paddingTop: insets.top + 8 }]}>
        <PressableScale onPress={closeSettings} label="Back">
          <View style={[styles.back, { backgroundColor: c.surface, borderColor: c.lineStrong }]}>
            <Ionicons name="chevron-back" size={20} color={c.ink} />
          </View>
        </PressableScale>
        <AppText role="title">Settings</AppText>
      </View>

      <ScrollView contentContainerStyle={{ paddingHorizontal: GUTTER, paddingTop: 8, paddingBottom: insets.bottom + 32, gap: 24 }}>
        <View style={{ gap: 10 }}>
          <SectionLabel>Feedback</SectionLabel>
          <Group>
            <Row
              icon={settings.sound ? 'volume-high' : 'volume-mute'}
              title="Sound"
              detail="Cries, rewards and evolution music"
              last
              right={
                <Switch
                  value={settings.sound}
                  onValueChange={(on) => {
                    feedback.tap()
                    setSound(on)
                  }}
                  trackColor={{ true: h.accent, false: c.sunken }}
                  thumbColor="#FFFFFF"
                  ios_backgroundColor={c.sunken}
                  accessibilityLabel="Sound"
                />
              }
            />
          </Group>
        </View>

        <View style={{ gap: 10 }}>
          <SectionLabel>Data</SectionLabel>
          <Group>
            <Row
              icon="refresh"
              tint={c.danger}
              title="Reset app"
              detail="Erase your partner, Pokédex, tasks and streak everywhere"
              last
              onPress={confirming ? undefined : () => setConfirming(true)}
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
          </Group>
        </View>

        <AppText role="hud" tone="ink3" style={{ textAlign: 'center' }}>
          PokeFocus 1.0
        </AppText>
      </ScrollView>
    </View>
  )
}

const styles = StyleSheet.create({
  top: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: GUTTER, paddingBottom: 16 },
  back: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center', borderWidth: 1 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 64, paddingVertical: 12 },
  icon: { width: 34, height: 34, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
})
