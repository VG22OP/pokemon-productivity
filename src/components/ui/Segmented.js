import { useEffect, useRef, useState } from 'react'
import { Animated, Pressable, View } from 'react-native'
import { useTheme } from '../../theme/ThemeContext'
import { motion, radius } from '../../theme/tokens'
import { feedback } from '../../services/feedback'
import { AppText } from './AppText'

const PAD = 4

// Full-width segmented control: equal segments, a paper thumb that springs between them.
export function Segmented({ options, value, onChange, disabled, label }) {
  const { c, shadow } = useTheme()
  const [width, setWidth] = useState(0)
  const index = Math.max(0, options.findIndex((o) => o.key === value))
  const segment = width ? (width - PAD * 2) / options.length : 0
  const x = useRef(new Animated.Value(0)).current
  const placed = useRef(false)

  useEffect(() => {
    if (!segment) return
    if (!placed.current) {
      x.setValue(index * segment)
      placed.current = true
      return
    }
    Animated.timing(x, { toValue: index * segment, duration: 280, easing: motion.ease.spring, useNativeDriver: true }).start()
  }, [index, segment, x])

  return (
    <View
      accessibilityRole="radiogroup"
      accessibilityLabel={label}
      onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
      style={{ height: 44, padding: PAD, borderRadius: radius.pill, backgroundColor: c.sunken, flexDirection: 'row', opacity: disabled ? 0.55 : 1 }}
    >
      {segment > 0 && (
        <Animated.View
          style={[
            shadow.card[0],
            { position: 'absolute', top: PAD, left: PAD, width: segment, bottom: PAD, borderRadius: radius.pill, backgroundColor: c.surface, transform: [{ translateX: x }] },
          ]}
        />
      )}
      {options.map((o) => {
        const on = o.key === value
        return (
          <Pressable
            key={o.key}
            disabled={disabled}
            onPress={() => {
              if (on) return
              feedback.tap()
              onChange(o.key)
            }}
            accessibilityRole="radio"
            accessibilityState={{ selected: on, disabled }}
            style={{ flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 6 }}
          >
            <AppText role="label" tone={on ? 'ink' : 'ink2'} fit>
              {o.label}
            </AppText>
          </Pressable>
        )
      })}
    </View>
  )
}
