import { View } from 'react-native'
import { useTheme } from '../../theme/ThemeContext'
import { type } from '../../theme/tokens'
import { useRemaining } from '../../hooks/useCountdown'
import { AppText } from '../ui/AppText'

export const formatClock = (ms) => {
  const s = Math.ceil(ms / 1000)
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`
}

// Every glyph sits in a fixed-width cell, so the display never shifts as seconds tick. Only the digits re-render
// each second. (Session progress lives in the gauge over the partner's head.)
function Digits({ timer, size }) {
  const { c } = useTheme()
  const remainingMs = useRemaining(timer)
  const seconds = Math.ceil(remainingMs / 1000)
  const text = formatClock(remainingMs)
  const digitW = size * 0.6
  const colonW = size * 0.3
  const font = { fontSize: size, lineHeight: Math.round(size * 1.08) }

  return (
    <View
      style={{ flexDirection: 'row' }}
      accessibilityRole="timer"
      accessibilityLabel={`${Math.floor(seconds / 60)} minutes ${seconds % 60} seconds remaining`}
    >
      {text.split('').map((ch, i) => (
        <View key={i} style={{ width: ch === ':' ? colonW : digitW, alignItems: 'center' }}>
          <AppText role="timer" style={[font, ch === ':' ? { color: c.ink3 } : null]}>
            {ch}
          </AppText>
        </View>
      ))}
    </View>
  )
}

// `size` scales the digits. `caption` is a line of text, or a node (the focus-length stepper) shown in its place.
export function TimerDisplay({ timer, caption, size = type.timer.fontSize }) {
  return (
    <View style={{ alignItems: 'center', gap: 6 }}>
      <Digits timer={timer} size={size} />
      {typeof caption === 'string' ? (
        <AppText role="hud" tone="ink3" fit>
          {caption}
        </AppText>
      ) : (
        caption
      )}
    </View>
  )
}
