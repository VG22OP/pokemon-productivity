import { StyleSheet, View } from 'react-native'
import { useTheme } from '../../theme/ThemeContext'
import { SUBJECTS } from '../../data/pokemon'
import { AppText } from '../ui/AppText'

// 2×2 record divided by hairlines; numbers carry the hierarchy, no boxes.
export function RecordGrid({ items }) {
  const { c } = useTheme()
  const line = StyleSheet.hairlineWidth
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', borderTopWidth: line, borderColor: c.lineStrong }}>
      {items.map((it, i) => (
        <View
          key={it.label}
          style={{ width: '50%', paddingVertical: 16, paddingLeft: i % 2 ? 16 : 0, borderBottomWidth: line, borderLeftWidth: i % 2 ? line : 0, borderColor: c.lineStrong, gap: 2 }}
        >
          <AppText role="stat" fit>
            {it.value}
          </AppText>
          <AppText role="caption" tone="ink2" fit>
            {it.label}
          </AppText>
        </View>
      ))}
    </View>
  )
}

const hours = (min) => (min >= 60 ? `${(min / 60).toFixed(1)} h` : `${min} min`)

// Study time per NEET subject, bars relative to the strongest subject.
export function SubjectBars({ bySubject }) {
  const { c, h } = useTheme()
  const max = Math.max(1, ...SUBJECTS.map((s) => bySubject[s.key] ?? 0))
  return (
    <View style={{ gap: 14 }}>
      {SUBJECTS.map((s) => {
        const min = bySubject[s.key] ?? 0
        return (
          <View key={s.key} style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
            <AppText role="label" tone="ink2" style={{ width: 78 }} fit>
              {s.label}
            </AppText>
            <View style={{ flex: 1, height: 6, borderRadius: 3, backgroundColor: c.sunken, overflow: 'hidden' }}>
              <View style={{ width: `${(min / max) * 100}%`, height: 6, borderRadius: 3, backgroundColor: h.accent }} />
            </View>
            <AppText role="label" style={{ width: 56, textAlign: 'right' }} fit>
              {hours(min)}
            </AppText>
          </View>
        )
      })}
    </View>
  )
}
