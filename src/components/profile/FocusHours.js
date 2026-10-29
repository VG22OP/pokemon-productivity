import { memo } from 'react'
import { StyleSheet, View } from 'react-native'
import { useTheme } from '../../theme/ThemeContext'
import { radius } from '../../theme/tokens'
import { formatMinutes } from '../../data/analytics'
import { AppText } from '../ui/AppText'

const TICKS = [
  { at: 0, label: '12A' },
  { at: 6, label: '6A' },
  { at: 12, label: '12P' },
  { at: 18, label: '6P' },
]
const BAR_H = 72
const hourName = (h) => `${h % 12 === 0 ? 12 : h % 12} ${h < 12 ? 'AM' : 'PM'}`
const hourRange = (h) => `${hourName(h)} to ${hourName((h + 1) % 24)}`

// When in the day the trainer focuses most: one bar per hour (Indian time), the busiest hour lit.
// Data comes from analytics.focusByHour, i.e. only from recorded sessions.
export const FocusHours = memo(function FocusHours({ data }) {
  const { c, h } = useTheme()
  const { hours, total, peak, days } = data
  const max = Math.max(1, ...hours)
  const summary = peak === null ? 'Finish a few sessions to see the hours you focus best.' : `You focus most between ${hourRange(peak)}: ${formatMinutes(hours[peak])} in the last ${days} days.`

  return (
    <View style={[styles.card, { backgroundColor: c.surface, borderColor: c.lineStrong }]} accessible accessibilityLabel={summary}>
      <View style={styles.head}>
        <AppText role="hud" tone="ink3" fit style={{ flexShrink: 1 }}>
          When you focus most
        </AppText>
        <AppText role="hud" tone="ink3" fit>
          {days} days
        </AppText>
      </View>

      <View>
        <View style={[styles.bars, { borderBottomColor: c.lineStrong }]}>
          {hours.map((m, i) => (
            <View key={i} style={{ flex: 1, height: BAR_H, justifyContent: 'flex-end' }}>
              <View
                style={{
                  height: m ? Math.max(4, (m / max) * BAR_H) : 2,
                  borderTopLeftRadius: 3,
                  borderTopRightRadius: 3,
                  backgroundColor: i === peak ? h.accent : m ? h.chart : c.sunken,
                  opacity: i === peak ? 1 : m ? 0.5 : 1,
                }}
              />
            </View>
          ))}
        </View>
        <View style={{ height: 14, marginTop: 6 }}>
          {TICKS.map((t) => (
            <AppText key={t.at} role="hud" tone="ink3" style={{ position: 'absolute', left: `${(t.at / 24) * 100}%`, fontSize: 9 }}>
              {t.label}
            </AppText>
          ))}
        </View>
      </View>

      {peak === null ? (
        <AppText role="label" tone="ink2">
          {summary}
        </AppText>
      ) : (
        <View style={{ gap: 2 }}>
          <AppText role="hud" tone="ink3">
            Your best hour
          </AppText>
          {/* stacked, not side by side: a long hour range or large phone text never pushes past the card */}
          <AppText role="stat" fit style={{ color: h.accentInk }}>
            {hourRange(peak)}
          </AppText>
          <AppText role="label" tone="ink2" fit>
            {formatMinutes(hours[peak])} · {Math.round((hours[peak] / total) * 100)}% of your focus
          </AppText>
        </View>
      )}
    </View>
  )
})

const styles = StyleSheet.create({
  card: { borderRadius: radius.panel, borderWidth: StyleSheet.hairlineWidth, padding: 16, gap: 14 },
  head: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 12 },
  bars: { flexDirection: 'row', gap: 2, borderBottomWidth: StyleSheet.hairlineWidth },
})