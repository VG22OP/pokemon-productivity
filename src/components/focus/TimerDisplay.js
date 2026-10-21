import { View } from 'react-native'
import { useTheme } from '../../theme/ThemeContext'
import { type } from '../../theme/tokens'
import { AppText } from '../ui/AppText'

const DIGIT_W = type.timer.fontSize * 0.6
const COLON_W = type.timer.fontSize * 0.3

// Every glyph sits in a fixed-width cell, so the display never shifts as seconds tick.
// The hairline under it is the elapsed-time track (linear: it represents time itself).
export function TimerDisplay({ remainingMs, totalMs, caption }) {
  const { c, h } = useTheme()
  const seconds = Math.ceil(remainingMs / 1000)
  const text = `${String(Math.floor(seconds / 60)).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`
  const elapsed = 1 - Math.max(0, Math.min(1, remainingMs / totalMs))

  return (
    <View
      style={{ alignItems: 'center', gap: 10 }}
      accessibilityRole="timer"
      accessibilityLabel={`${Math.floor(seconds / 60)} minutes ${seconds % 60} seconds remaining`}
    >
      <View style={{ flexDirection: 'row' }}>
        {text.split('').map((ch, i) => (
          <View key={i} style={{ width: ch === ':' ? COLON_W : DIGIT_W, alignItems: 'center' }}>
            <AppText role="timer" style={ch === ':' ? { color: c.ink3 } : null}>
              {ch}
            </AppText>
          </View>
        ))}
      </View>
      <View style={{ width: DIGIT_W * 4 + COLON_W, height: 2, borderRadius: 1, backgroundColor: c.line, overflow: 'hidden' }}>
        <View style={{ width: `${elapsed * 100}%`, height: 2, backgroundColor: h.accent }} />
      </View>
      <AppText role="hud" tone="ink3">
        {caption}
      </AppText>
    </View>
  )
}
