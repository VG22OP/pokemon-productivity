import { useState } from 'react'
import { StyleSheet, View } from 'react-native'
import { useTheme } from '../../theme/ThemeContext'
import { radius } from '../../theme/tokens'
import { AppText } from '../ui/AppText'
import { Button } from '../ui/Button'
import { SectionLabel } from '../ui/SectionLabel'
import { useIsTestMode } from '../../dev/testMode'
import { devFinishTimerNow } from '../../store/game'
import { toast } from '../../store/ui'
import { enterTestMode, exitTestMode, giveXp, raiseToLevel, resetTestProgression, megaReport, TEST_LEVELS, previewSessionEnd, previewBreakEnd, previewLeagueUp, previewAchievement } from '../../dev/testActions'

// DEVELOPMENT / TESTING ONLY. Rendered by SettingsScreen under `__DEV__`, so it is not in a release build.
// Every control goes through the real game store (dev/testActions.js); see dev/testMode.js for the safety rules.
export function TestingPanel() {
  const { c } = useTheme()
  const testing = useIsTestMode()
  const [report, setReport] = useState(null)

  return (
    <View style={{ gap: 10 }}>
      <SectionLabel>Testing (development build only)</SectionLabel>
      <View style={[styles.box, { backgroundColor: c.surface, borderColor: c.lineStrong }]}>
        <Button title="Finish the current timer now" variant="secondary" icon="play-skip-forward" onPress={() => devFinishTimerNow() || toast('Start a timer first.')} />
        <AppText role="caption" tone="ink3">
          Ends the running or paused session through the normal finish, with its full rewards. With test mode off, that progress is real and syncs to your account.
        </AppText>
        <AppText role="caption" tone="ink3">
          Previews: the real moments, shown without changing any progress.
        </AppText>
        <View style={styles.grid}>
          <Button title="Session end" variant="secondary" onPress={() => previewSessionEnd()} containerStyle={styles.cell} />
          <Button title="Break end" variant="secondary" onPress={previewBreakEnd} containerStyle={styles.cell} />
          <Button title="Daily goal" variant="secondary" onPress={() => previewSessionEnd({ goal: true })} containerStyle={styles.cell} />
          <Button title="League up" variant="secondary" onPress={previewLeagueUp} containerStyle={styles.cell} />
          <Button title="Shiny frame" variant="secondary" onPress={() => previewAchievement('focus-legend')} containerStyle={styles.cell} />
          <Button title="Purple frame" variant="secondary" onPress={() => previewAchievement('evolution-master')} containerStyle={styles.cell} />
        </View>
        <View style={[styles.rule, { backgroundColor: c.line }]} />
        <AppText tone="ink2">
          {testing
            ? 'Test mode is on: tasks are unlimited and pay 100 EXP, and nothing is sent to your cloud save. Your real progress is backed up on this phone.'
            : 'Turn test mode on to use these controls. Your real progress is backed up first and restored when you turn it off.'}
        </AppText>

        <Button
          title={testing ? 'Turn off test mode and restore my progress' : 'Turn on test mode'}
          variant={testing ? 'secondary' : 'primary'}
          onPress={testing ? exitTestMode : enterTestMode}
        />

        {testing && (
          <>
            <View style={styles.grid}>
              <Button title="+100 EXP" variant="secondary" onPress={() => giveXp(100)} containerStyle={styles.cell} />
              <Button title="+500 EXP" variant="secondary" onPress={() => giveXp(500)} containerStyle={styles.cell} />
              {TEST_LEVELS.map((level) => (
                <Button key={level} title={`Set to Lv${level}`} variant="secondary" onPress={() => raiseToLevel(level)} containerStyle={styles.cell} />
              ))}
            </View>
            <Button title="Check Mega eligibility" variant="secondary" onPress={() => setReport(megaReport())} />
            {report && (
              <AppText role="caption" tone="ink2" accessibilityLiveRegion="polite">
                {report}
              </AppText>
            )}
            <Button title="Reset test progression" variant="danger" onPress={resetTestProgression} feedback="locked" />
            <AppText role="caption" tone="ink3">
              Set to Lv raises only. Reset starts the current partner over at Lv1 without touching other Pokémon, your account or the cloud.
            </AppText>
          </>
        )}
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  box: { borderRadius: radius.panel, borderWidth: StyleSheet.hairlineWidth, padding: 14, gap: 12 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  cell: { flexGrow: 1, flexBasis: '45%' },
  rule: { height: StyleSheet.hairlineWidth },
})
