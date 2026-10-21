import { View } from 'react-native'
import { useTheme } from '../../theme/ThemeContext'
import { AppText } from '../ui/AppText'

// Four weeks of days, oldest top-left. Sequential single hue (light → dark) by focus minutes,
// with a Less → More key so the shading is never the only explanation.
const LEVELS = [0, 0.35, 0.65, 1]
const level = (min) => (min === 0 ? 0 : min < 50 ? 1 : min < 100 ? 2 : 3)

function Cell({ v, today, size }) {
  const { c, h } = useTheme()
  return (
    <View style={{ width: size, height: size, borderRadius: 4, backgroundColor: c.sunken, overflow: 'hidden', borderWidth: today ? 1.5 : 0, borderColor: c.ink }}>
      {v > 0 && <View style={{ flex: 1, backgroundColor: h.chart, opacity: LEVELS[v] }} />}
    </View>
  )
}

export function ActivityGrid({ grid }) {
  const weeks = [0, 1, 2, 3].map((w) => grid.slice(w * 7, w * 7 + 7))
  return (
    <View style={{ gap: 10 }} accessibilityLabel={`Active on ${grid.filter((d) => d.minutes > 0).length} of the last 28 days`}>
      <View style={{ gap: 4 }}>
        {weeks.map((week, i) => (
          <View key={i} style={{ flexDirection: 'row', gap: 4 }}>
            {week.map((d, j) => (
              <View key={j} style={{ flex: 1, aspectRatio: 1 }}>
                <Cell v={level(d.minutes)} today={d.isToday} size="100%" />
              </View>
            ))}
          </View>
        ))}
      </View>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-end', gap: 4 }}>
        <AppText role="caption" tone="ink3" style={{ marginRight: 2 }}>
          Less
        </AppText>
        {[0, 1, 2, 3].map((v) => (
          <Cell key={v} v={v} size={12} />
        ))}
        <AppText role="caption" tone="ink3" style={{ marginLeft: 2 }}>
          More
        </AppText>
      </View>
    </View>
  )
}
