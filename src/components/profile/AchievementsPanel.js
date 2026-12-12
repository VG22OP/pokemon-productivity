import { ScrollView, StyleSheet, View } from 'react-native'
import { useTheme } from '../../theme/ThemeContext'
import { radius } from '../../theme/tokens'
import { useAchievements } from '../../hooks/useAchievements'
import { AppText } from '../ui/AppText'
import { Reveal } from '../ui/Reveal'
import { AchievementsSection } from './AchievementsSection'

// Desktop only (logic/layout.js): achievements in their own panel on the right of the screen, always in view
// whichever tab is open. Mirrors the side rail on the left. On narrower screens they stay in Profile.
export function AchievementsPanel() {
  const { c, h } = useTheme()
  const { stats, phases, wearing, done, total } = useAchievements()
  const share = total ? done / total : 0
  return (
    <View style={[styles.panel, { backgroundColor: c.bg, borderLeftColor: c.lineStrong }]} accessibilityRole="complementary" accessibilityLabel="Achievements">
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <Reveal index={0} style={{ gap: 10 }}>
          <AppText role="hud" tone="ink3">
            Achievements
          </AppText>
          <View style={styles.summary}>
            <AppText role="stat">
              {done}
              <AppText role="heading" tone="ink3">{` / ${total}`}</AppText>
            </AppText>
            <AppText role="caption" tone="ink2">
              complete
            </AppText>
          </View>
          <View style={[styles.track, { backgroundColor: c.sunken }]} accessibilityRole="progressbar" accessibilityValue={{ min: 0, max: total, now: done }}>
            <View style={[styles.fill, { width: `${share * 100}%`, backgroundColor: h.accent }]} />
          </View>
        </Reveal>
        <Reveal index={1}>
          <AchievementsSection stats={stats} phases={phases} wearing={wearing} />
        </Reveal>
      </ScrollView>
    </View>
  )
}

const styles = StyleSheet.create({
  panel: { flex: 1, borderLeftWidth: StyleSheet.hairlineWidth },
  content: { paddingHorizontal: 20, paddingTop: 28, paddingBottom: 32, gap: 24 },
  summary: { flexDirection: 'row', alignItems: 'baseline', gap: 8 },
  track: { height: 6, borderRadius: radius.pill, overflow: 'hidden' },
  fill: { height: 6, borderRadius: radius.pill },
})
