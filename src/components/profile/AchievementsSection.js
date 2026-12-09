import { StyleSheet, View } from 'react-native'
import { Ionicons } from '@expo/vector-icons'
import { setFrame } from '../../store/game'
import { toast } from '../../store/ui'
import { feedback } from '../../services/feedback'
import { ACHIEVEMENTS } from '../../data/achievements'
import { TIERS, TIER_ORDER, frameById } from '../../data/frames'
import { progressOf } from '../../logic/achievements'
import { useTheme } from '../../theme/ThemeContext'
import { radius } from '../../theme/tokens'
import { AppText } from '../ui/AppText'
import { Avatar } from '../ui/Avatar'
import { PressableScale } from '../ui/PressableScale'

// Four bars, one per phase: done ones full in the tier's colour, the current one filled as far as it has got.
function Phases({ phase, fraction, color }) {
  const { c } = useTheme()
  return (
    <View style={{ flexDirection: 'row', gap: 4 }}>
      {[0, 1, 2, 3].map((i) => (
        <View key={i} style={{ flex: 1, height: 6, borderRadius: 3, backgroundColor: c.sunken, overflow: 'hidden' }}>
          <View style={{ width: `${i < phase ? 100 : i === phase ? fraction * 100 : 0}%`, height: 6, backgroundColor: color }} />
        </View>
      ))}
    </View>
  )
}

function AchievementCard({ achievement, value, stored, wearing }) {
  const { c } = useTheme()
  const tier = TIERS[achievement.tier]
  const frame = frameById(achievement.frame.id)
  const live = progressOf(achievement, value)
  // the saved phase can be ahead of today's value (trimmed history): progress never shows less than earned
  const phase = Math.max(live.phase, stored ?? 0)
  const complete = phase >= achievement.phases.length
  const next = achievement.phases[phase]
  const fraction = phase > live.phase ? 0 : live.fraction
  const wearingIt = wearing === frame.id

  const wear = () => {
    if (!complete || wearingIt) return
    feedback.select()
    if (setFrame(frame.id)) toast(`${frame.name} frame equipped`)
  }
  const body = (
    <View style={[styles.card, { backgroundColor: c.surface, borderColor: complete ? tier.ink : c.lineStrong }]}>
      <View style={[styles.icon, { backgroundColor: `${tier.ink}2E` }]}>
        <Ionicons name={achievement.icon} size={20} color={tier.ink} />
      </View>
      <View style={{ flex: 1, gap: 6 }}>
        <View style={{ gap: 2 }}>
          <AppText role="bodyStrong" fit>
            {achievement.title}
          </AppText>
          <AppText role="caption" tone="ink2">
            {complete ? (wearingIt ? `Wearing the ${frame.name} frame` : `${frame.name} frame unlocked · tap to wear`) : achievement.goal(next)}
          </AppText>
        </View>
        <Phases phase={phase} fraction={fraction} color={tier.ink} />
        <AppText role="hud" tone="ink3">
          {complete ? 'Complete' : `${achievement.show(Math.floor(value))} · phase ${phase + 1} of ${achievement.phases.length}`}
        </AppText>
      </View>
      <View style={{ opacity: complete ? 1 : 0.45 }}>
        <Avatar id={null} size={48} frame={frame.id} />
        {!complete && (
          <View style={[styles.lock, { backgroundColor: c.inverse }]}>
            <Ionicons name="lock-closed" size={10} color={c.onInverse} />
          </View>
        )}
      </View>
    </View>
  )
  return complete ? (
    <PressableScale onPress={wear} label={`${achievement.title}, complete. ${wearingIt ? 'Wearing its frame' : 'Tap to wear its frame'}`} scaleTo={0.98}>
      {body}
    </PressableScale>
  ) : (
    <View accessible accessibilityLabel={`${achievement.title}. ${achievement.goal(next)}. Phase ${phase + 1} of ${achievement.phases.length}.`}>
      {body}
    </View>
  )
}

// Achievements grouped by tier, easiest first, so the climb from Bronze to Shiny reads at a glance.
// stats: logic/achievements.js achievementStats · phases: the saved phase map · wearing: the equipped frame id
export function AchievementsSection({ stats, phases, wearing }) {
  return (
    <View style={{ gap: 18 }}>
      {TIER_ORDER.map((key) => {
        const tier = TIERS[key]
        const list = ACHIEVEMENTS.filter((a) => a.tier === key)
        const done = list.filter((a) => (phases?.[a.id] ?? 0) >= a.phases.length).length
        return (
          <View key={key} style={{ gap: 8 }}>
            <View style={styles.tierRow}>
              <View style={[styles.tierChip, { backgroundColor: `${tier.ink}26` }]}>
                <AppText role="hud" style={{ color: tier.ink }}>
                  {tier.label}
                </AppText>
              </View>
              <AppText role="caption" tone="ink3" style={{ flex: 1 }}>
                {tier.rarity} frames
              </AppText>
              <AppText role="hud" tone="ink3">
                {done}/{list.length}
              </AppText>
            </View>
            {list.map((a) => (
              <AchievementCard key={a.id} achievement={a} value={stats[a.metric] ?? 0} stored={phases?.[a.id]} wearing={wearing} />
            ))}
          </View>
        )
      })}
    </View>
  )
}

const styles = StyleSheet.create({
  card: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, borderRadius: radius.panel, borderWidth: StyleSheet.hairlineWidth },
  icon: { width: 44, height: 44, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  lock: { position: 'absolute', right: -4, bottom: -4, width: 20, height: 20, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  tierRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  tierChip: { borderRadius: radius.pill, paddingHorizontal: 10, paddingVertical: 4 },
})
