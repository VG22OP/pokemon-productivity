import { useState } from 'react'
import { Pressable, StyleSheet, View } from 'react-native'
import { useTheme } from '../../theme/ThemeContext'
import { formatMinutes } from '../../data/analytics'
import { feedback } from '../../services/feedback'
import { AppText } from '../ui/AppText'

const HEIGHT = 120

// Last 7 days of focus minutes. Single series: one hue, no legend (the section title names it).
// Bars grow from a recessive baseline with 4px rounded data-ends and a 2px gap. Tap a bar
// (hit target = the whole column) for its value; today is selected by default.
export function FocusBars({ days }) {
  const { c, h } = useTheme()
  const [selected, setSelected] = useState(days.length - 1)
  const max = Math.max(50, ...days.map((d) => d.minutes))
  const pick = days[selected]

  return (
    <View style={{ gap: 10 }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' }}>
        <AppText role="label" tone="ink2">
          {pick.isToday ? 'Today' : pick.date}
        </AppText>
        <AppText role="bodyStrong" style={{ fontVariant: ['tabular-nums'] }}>
          {formatMinutes(pick.minutes)}
        </AppText>
      </View>

      <View style={{ height: HEIGHT, flexDirection: 'row', alignItems: 'flex-end', gap: 2, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: c.lineStrong }}>
        {days.map((d, i) => {
          const on = i === selected
          const barH = d.minutes ? Math.max(4, (d.minutes / max) * (HEIGHT - 8)) : 0
          return (
            <Pressable
              key={i}
              onPress={() => {
                feedback.tap()
                setSelected(i)
              }}
              accessibilityRole="button"
              accessibilityLabel={`${d.date}: ${formatMinutes(d.minutes)}`}
              style={{ flex: 1, height: '100%', justifyContent: 'flex-end', alignItems: 'center', paddingHorizontal: 6 }}
            >
              {on && <View style={{ position: 'absolute', top: 0, bottom: 0, width: '100%', borderRadius: 6, backgroundColor: c.sunken, opacity: 0.6 }} />}
              <View style={{ width: '100%', maxWidth: 22, height: barH, borderTopLeftRadius: 4, borderTopRightRadius: 4, backgroundColor: h.chart, opacity: on ? 1 : 0.55 }} />
            </Pressable>
          )
        })}
      </View>

      <View style={{ flexDirection: 'row', gap: 2 }}>
        {days.map((d, i) => (
          <AppText key={i} role="caption" tone={i === selected ? 'ink' : 'ink3'} style={{ flex: 1, textAlign: 'center' }}>
            {d.label}
          </AppText>
        ))}
      </View>
    </View>
  )
}
