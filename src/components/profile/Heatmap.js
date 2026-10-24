import { useState } from 'react'
import { Pressable, View } from 'react-native'
import { useTheme } from '../../theme/ThemeContext'
import { HEAT_LEVELS, formatMinutes } from '../../data/analytics'
import { feedback } from '../../services/feedback'
import { AppText } from '../ui/AppText'

const GAP = 3
const LABEL_W = 28
const DAY_LABELS = ['Mon', '', 'Wed', '', 'Fri', '', '']
const SHADE = [0, 0.28, 0.52, 0.76, 1] // opacity of the habitat colour per level; level 0 is the empty cell colour

const dateLabel = (key) => new Date(`${key}T12:00:00`).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' })

// A GitHub-style year-at-a-glance: one column per week (Monday at the top), the newest on the right,
// one square per day shaded by that day's recorded focus minutes. `heatmap` comes from
// analytics.buildHeatmap, i.e. only from the activity log: a day with nothing logged is the empty
// colour. Tap a square to read its date and minutes.
export function Heatmap({ heatmap }) {
  const { c, h } = useTheme()
  const [width, setWidth] = useState(0)
  const [picked, setPicked] = useState(null)
  const weeks = heatmap.weeks.length
  const cell = Math.max(8, Math.floor((width - LABEL_W - GAP * (weeks - 1)) / weeks))
  const cells = heatmap.weeks.flat()
  const pick = picked && cells.find((d) => d.key === picked)

  return (
    <View style={{ gap: 12 }} onLayout={(e) => setWidth(e.nativeEvent.layout.width)}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' }}>
        <AppText role="label" tone="ink2">
          {pick ? dateLabel(pick.key) : `Last ${weeks} weeks`}
        </AppText>
        <AppText role="bodyStrong" style={{ fontVariant: ['tabular-nums'] }}>
          {pick ? (pick.minutes ? formatMinutes(pick.minutes) : 'No focus') : `${heatmap.activeDays} active days`}
        </AppText>
      </View>

      {width > 0 && (
        <View accessibilityLabel={`Focus heatmap: ${heatmap.activeDays} active days in the last ${weeks} weeks`}>
          {/* month labels sit above the first week of each month */}
          <View style={{ height: 14, marginLeft: LABEL_W }}>
            {heatmap.months.filter((m, i, all) => !(all[i + 1] && all[i + 1].week - m.week < 2)).map((m) => (
              <AppText key={`${m.week}-${m.label}`} role="caption" tone="ink3" style={{ position: 'absolute', left: m.week * (cell + GAP) }}>
                {m.label}
              </AppText>
            ))}
          </View>
          <View style={{ flexDirection: 'row' }}>
            <View style={{ width: LABEL_W, gap: GAP }}>
              {DAY_LABELS.map((d, i) => (
                <View key={i} style={{ height: cell, justifyContent: 'center' }}>
                  <AppText role="caption" tone="ink3">
                    {d}
                  </AppText>
                </View>
              ))}
            </View>
            <View style={{ flexDirection: 'row', gap: GAP }}>
              {heatmap.weeks.map((week, w) => (
                <View key={w} style={{ gap: GAP }}>
                  {week.map((d) =>
                    d.future ? (
                      <View key={d.key} style={{ width: cell, height: cell }} />
                    ) : (
                      <Pressable
                        key={d.key}
                        onPress={() => {
                          feedback.tap()
                          setPicked(d.key === picked ? null : d.key)
                        }}
                        accessibilityLabel={`${dateLabel(d.key)}: ${d.minutes ? formatMinutes(d.minutes) : 'no focus'}`}
                        style={{
                          width: cell,
                          height: cell,
                          borderRadius: 3,
                          backgroundColor: c.sunken,
                          overflow: 'hidden',
                          borderWidth: d.isToday || d.key === picked ? 1.5 : 0,
                          borderColor: c.ink,
                        }}
                      >
                        {d.level > 0 && <View style={{ flex: 1, backgroundColor: h.chart, opacity: SHADE[d.level] }} />}
                      </Pressable>
                    ),
                  )}
                </View>
              ))}
            </View>
          </View>
        </View>
      )}

      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <AppText role="caption" tone="ink3">
          Minutes of focus per day
        </AppText>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }} accessibilityLabel={`Shades: ${HEAT_LEVELS.map((l) => l.label).join(', ')}`}>
          <AppText role="caption" tone="ink3" style={{ marginRight: 2 }}>
            Less
          </AppText>
          {HEAT_LEVELS.map((l) => (
            <View key={l.level} style={{ width: 12, height: 12, borderRadius: 3, backgroundColor: c.sunken, overflow: 'hidden' }}>
              {l.level > 0 && <View style={{ flex: 1, backgroundColor: h.chart, opacity: SHADE[l.level] }} />}
            </View>
          ))}
          <AppText role="caption" tone="ink3" style={{ marginLeft: 2 }}>
            More
          </AppText>
        </View>
      </View>
      <AppText role="caption" tone="ink3">
        {HEAT_LEVELS.slice(1).map((l) => l.label).join(' · ')}
      </AppText>
    </View>
  )
}
