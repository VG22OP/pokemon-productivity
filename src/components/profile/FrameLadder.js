import { StyleSheet, View } from 'react-native'
import { useTheme } from '../../theme/ThemeContext'
import { radius } from '../../theme/tokens'
import { toast } from '../../store/ui'
import { setFrame } from '../../store/game'
import { feedback } from '../../services/feedback'
import { FRAMES, TIERS, TIER_ORDER } from '../../data/frames'
import { achievementById } from '../../data/achievements'
import { unlockedFrameIds } from '../../logic/achievements'
import { AppText } from '../ui/AppText'
import { FrameChoice } from './FrameChoice'
import { TierPips } from './TierPips'

// Every frame as a ladder: one rung per tier, Classic at the foot of the climb and Shiny at the top, each rung
// naming its rarity and how much of it is earned, so the harder frames read as the grander ones.
export function FrameLadder({ avatarId, equipped, phases }) {
  const { c } = useTheme()
  const unlocked = unlockedFrameIds(phases)
  const wearing = equipped ?? 'classic'

  const pick = (frame) => {
    if (!unlocked.includes(frame.id)) {
      feedback.locked()
      toast(`Complete ${achievementById(frame.achievement).title} to unlock`)
      return
    }
    if (frame.id === wearing) return
    feedback.select()
    if (setFrame(frame.id)) toast(`${frame.name} frame equipped`)
  }

  return (
    <View style={{ gap: 8 }}>
      {['classic', ...TIER_ORDER].map((key) => {
        const tier = TIERS[key]
        const frames = FRAMES.filter((f) => f.tier === key)
        const earned = frames.filter((f) => unlocked.includes(f.id)).length
        return (
          <View key={key} style={[styles.rung, { backgroundColor: c.surface, borderColor: tier.ink ? `${tier.ink}66` : c.lineStrong }]}>
            <View style={styles.label}>
              <AppText role="bodyStrong" style={{ color: tier.ink ?? c.ink }} fit>
                {tier.label}
              </AppText>
              <AppText role="caption" tone="ink3" fit>
                {tier.rarity} · {earned}/{frames.length}
              </AppText>
              <TierPips rank={tier.rank} color={tier.ink ?? c.ink2} />
            </View>
            <View style={styles.frames}>
              {frames.map((frame) => (
                <FrameChoice key={frame.id} frame={frame} avatarId={avatarId} on={frame.id === wearing} open={unlocked.includes(frame.id)} onPress={pick} />
              ))}
            </View>
          </View>
        )
      })}
    </View>
  )
}

const styles = StyleSheet.create({
  rung: { flexDirection: 'row', alignItems: 'center', gap: 8, padding: 10, borderRadius: radius.panel, borderWidth: 1 },
  label: { flex: 1, minWidth: 0, gap: 4 },
  frames: { flexDirection: 'row', justifyContent: 'flex-end', gap: 4 },
})
