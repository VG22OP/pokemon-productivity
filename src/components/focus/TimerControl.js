import { useEffect, useRef } from 'react'
import { Animated, Pressable, View } from 'react-native'
import Svg, { Circle } from 'react-native-svg'
import { Ionicons } from '@expo/vector-icons'
import { useTheme } from '../../theme/ThemeContext'
import { motion } from '../../theme/tokens'
import { useReducedMotion } from '../../hooks/useReducedMotion'
import { feedback } from '../../services/feedback'
import { AppText } from '../ui/AppText'
import { PressableScale } from '../ui/PressableScale'

const STROKE = 4
const SIDE = 52

// The timer's main control, echoing the logo: a round button inside a stopwatch ring.
// idle: accent button with a slow breathing halo. running: dark button, the ring fills with
// elapsed time (linear: it represents time). paused: accent again, ring holds its place.
// Play/pause icons cross-fade with a spring pop; reset sits left once a session has begun.
// compact: smaller button and no caption, for short screens where the home must fit without scrolling.
export function TimerControl({ state, progress, onPrimary, onReset, compact }) {
  const { c, h } = useTheme()
  const BUTTON = compact ? 70 : 84
  const RING = compact ? 90 : 108
  const R = (RING - STROKE) / 2
  const CIRC = 2 * Math.PI * R
  const reduced = useReducedMotion()
  const press = useRef(new Animated.Value(1)).current
  const playing = useRef(new Animated.Value(state === 'running' ? 1 : 0)).current
  const halo = useRef(new Animated.Value(0)).current
  const running = state === 'running'

  useEffect(() => {
    Animated.timing(playing, { toValue: running ? 1 : 0, duration: 380, easing: motion.ease.spring, useNativeDriver: true }).start()
  }, [running, playing])

  useEffect(() => {
    if (state !== 'idle' || reduced) return
    const l = Animated.loop(
      Animated.sequence([
        Animated.timing(halo, { toValue: 1, duration: 1600, easing: motion.ease.inOut, useNativeDriver: true }),
        Animated.timing(halo, { toValue: 0, duration: 1600, easing: motion.ease.inOut, useNativeDriver: true }),
      ]),
    )
    l.start()
    return () => {
      l.stop()
      halo.setValue(0)
    }
  }, [state, reduced, halo])

  const pressTo = (v, d) => Animated.timing(press, { toValue: v, duration: d, easing: motion.ease.spring, useNativeDriver: true }).start()

  const label = state === 'running' ? 'Pause' : state === 'paused' ? 'Resume' : 'Start'
  const iconStyle = (show) => ({
    position: 'absolute',
    opacity: show,
    transform: [{ scale: show.interpolate({ inputRange: [0, 1], outputRange: [0.5, 1] }) }],
  })
  const showPause = playing
  const showPlay = playing.interpolate({ inputRange: [0, 1], outputRange: [1, 0] })

  return (
    <View style={{ alignItems: 'center', gap: 6 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 28 }}>
        <View style={{ width: SIDE, height: SIDE }}>
          {state !== 'idle' && (
            <PressableScale onPress={onReset} label="Reset timer">
              <View style={{ width: SIDE, height: SIDE, borderRadius: SIDE / 2, alignItems: 'center', justifyContent: 'center', backgroundColor: c.surface, borderWidth: 1, borderColor: c.lineStrong }}>
                <Ionicons name="refresh" size={20} color={c.ink} />
              </View>
            </PressableScale>
          )}
        </View>

        <View style={{ width: RING, height: RING, alignItems: 'center', justifyContent: 'center' }}>
          {state === 'idle' && (
            <Animated.View
              pointerEvents="none"
              style={{
                position: 'absolute',
                width: RING,
                height: RING,
                borderRadius: RING / 2,
                backgroundColor: h.accent,
                opacity: halo.interpolate({ inputRange: [0, 1], outputRange: [0.12, 0.26] }),
                transform: [{ scale: halo.interpolate({ inputRange: [0, 1], outputRange: [0.92, 1.06] }) }],
              }}
            />
          )}
          {state !== 'idle' && (
            <Svg width={RING} height={RING} style={{ position: 'absolute', transform: [{ rotate: '-90deg' }] }}>
              <Circle cx={RING / 2} cy={RING / 2} r={R} stroke={c.line} strokeWidth={STROKE} fill="none" />
              <Circle
                cx={RING / 2}
                cy={RING / 2}
                r={R}
                stroke={h.accent}
                strokeWidth={STROKE}
                strokeLinecap="round"
                fill="none"
                strokeDasharray={CIRC}
                strokeDashoffset={CIRC * (1 - Math.min(1, Math.max(0, progress)))}
              />
            </Svg>
          )}
          <Pressable
            onPress={() => {
              feedback[running ? 'tap' : 'select']()
              onPrimary()
            }}
            onPressIn={() => pressTo(0.92, motion.duration.press)}
            onPressOut={() => pressTo(1, motion.duration.release)}
            accessibilityRole="button"
            accessibilityLabel={`${label} timer`}
          >
            <Animated.View
              style={{
                width: BUTTON,
                height: BUTTON,
                borderRadius: BUTTON / 2,
                alignItems: 'center',
                justifyContent: 'center',
                backgroundColor: running ? c.surface : h.accent,
                borderWidth: running ? 1 : 0,
                borderColor: c.lineStrong,
                transform: [{ scale: press }],
              }}
            >
              <Animated.View style={iconStyle(showPlay)}>
                <Ionicons name="play" size={34} color="#FFFFFF" style={{ marginLeft: 4 }} />
              </Animated.View>
              <Animated.View style={iconStyle(showPause)}>
                <Ionicons name="pause" size={32} color={c.ink} />
              </Animated.View>
            </Animated.View>
          </Pressable>
        </View>

        <View style={{ width: SIDE, height: SIDE }} />
      </View>
      {compact ? null : (
        <AppText role="hud" tone="ink3">
          {label}
        </AppText>
      )}
    </View>
  )
}
