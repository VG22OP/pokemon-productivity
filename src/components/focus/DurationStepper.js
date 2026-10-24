import { useEffect, useRef } from 'react'
import { Pressable, View } from 'react-native'
import { Ionicons } from '@expo/vector-icons'
import { useTheme } from '../../theme/ThemeContext'
import { MODE_LIMITS } from '../../data/pokemon'
import { feedback } from '../../services/feedback'
import { AppText } from '../ui/AppText'

// One round step button. Press once to step; hold to keep stepping, faster after a moment.
function Step({ icon, label, disabled, onStep }) {
  const { c } = useTheme()
  const delay = useRef(null)
  const repeat = useRef(null)
  const step = useRef(onStep)
  step.current = onStep

  const stop = () => {
    clearTimeout(delay.current)
    clearInterval(repeat.current)
  }
  useEffect(() => stop, [])

  const start = () => {
    stop()
    step.current()
    delay.current = setTimeout(() => (repeat.current = setInterval(() => step.current(), 75)), 380)
  }

  return (
    <Pressable
      onPressIn={disabled ? undefined : start}
      onPressOut={stop}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      hitSlop={6}
      style={({ pressed }) => ({
        width: 40,
        height: 40,
        borderRadius: 20,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: c.surface,
        borderWidth: 1,
        borderColor: c.lineStrong,
        opacity: disabled ? 0.35 : 1,
        transform: [{ scale: pressed && !disabled ? 0.94 : 1 }],
      })}
    >
      <Ionicons name={icon} size={20} color={c.ink} />
    </Pressable>
  )
}

// "− 25 min +": the length of the next session of this mode (limits in MODE_LIMITS). It replaces the
// caption under the clock while a fresh timer waits to be started.
export function DurationStepper({ mode = 'focus', minutes, onChange }) {
  const { h } = useTheme()
  const { min: MIN, max: MAX, label: LABEL } = MODE_LIMITS[mode]
  // the buttons read the latest value through a ref so a held press keeps counting
  const live = useRef(minutes)
  live.current = minutes
  const by = (d) => () => {
    const next = Math.min(MAX, Math.max(MIN, live.current + d))
    if (next !== live.current) {
      live.current = next
      feedback.tap()
      onChange(next)
    }
  }

  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }} accessibilityRole="adjustable" accessibilityLabel={`${LABEL.toLowerCase()} length ${minutes} minutes`} accessibilityValue={{ min: MIN, max: MAX, now: minutes }}>
      <Step icon="remove" label="Shorter focus" disabled={minutes <= MIN} onStep={by(-1)} />
      <View style={{ minWidth: 92, alignItems: 'center' }}>
        <AppText role="hudLarge" style={{ color: h.accentInk, fontVariant: ['tabular-nums'] }}>
          {minutes} MIN
        </AppText>
        <AppText role="hud" tone="ink3">
          {LABEL}
        </AppText>
      </View>
      <Step icon="add" label="Longer focus" disabled={minutes >= MAX} onStep={by(1)} />
    </View>
  )
}
