import { useCallback, useEffect, useRef } from 'react'
import { Animated } from 'react-native'
import { motion } from '../../theme/tokens'

// A little victory celebration a Pokémon does after its move lands. Its parts each run on their own clock,
// so it never looks like one stiff loop:
//   hops     two bouncy hops, then a big jump with a full twirl, then a small settling hop; each take-off
//            stretches the body and each landing squashes it
//   sway     a quick side-to-side wiggle during the bouncy hops, and a smaller one after the twirl
//   shuffle  a step left and right during the bouncy hops, slower than the wiggle
// Each round ends back at rest; start() repeats it until stop(). Wire the values into the sprite's transform:
//   translateX: shuffle · translateY: hop · rotate · rotateY: twirl · scaleY: stretch (transformOrigin: 'bottom')
// `hop` is in px (0 at rest, negative in the air), so a contact shadow can shrink with it.
// LANDINGS: when (ms after play) each hop touches down, for effects timed to the landings.

// spin: that hop carries the full twirl through the air
const HOPS = [
  { height: 30, up: 170, down: 150 },
  { height: 24, up: 160, down: 140 },
  { height: 52, up: 270, down: 250, spin: true },
  { height: 10, up: 110, down: 100 },
]
const SQUASH = { down: 70, back: 120 }
const SWAY_DEG = 10
const SHUFFLE_PX = 14

const hopLength = (h) => h.up + h.down + SQUASH.down + SQUASH.back
export const LANDINGS = HOPS.reduce((at, h, i) => [...at, (i ? at[i - 1] + SQUASH.down + SQUASH.back : 0) + h.up + h.down], [])
const BOUNCY_MS = hopLength(HOPS[0]) + hopLength(HOPS[1]) // the bouncy hops, before the big jump
export const DANCE_MS = HOPS.reduce((sum, h) => sum + hopLength(h), 0) + 60 // one round, start to rest, with a little slack
const REST_MS = 700 // the breather between rounds

const timing = (value, toValue, duration, easing, delay = 0) => Animated.timing(value, { toValue, duration, easing, delay, useNativeDriver: true })

export function useVictoryDance() {
  const hop = useRef(new Animated.Value(0)).current
  const stretch = useRef(new Animated.Value(1)).current
  const sway = useRef(new Animated.Value(0)).current
  const shuffle = useRef(new Animated.Value(0)).current
  const spin = useRef(new Animated.Value(0)).current
  const running = useRef(null)
  const rest = useRef(null)

  // One round of the dance. `side` (1 or -1) mirrors it: the twirl turns the other way and the wiggle and
  // shuffle start on the other foot, so back-to-back rounds don't look identical.
  const round = useCallback(
    (side) => {
      spin.setValue(0)
      const hops = Animated.sequence(
        HOPS.map(({ height, up, down, spin: twirl }) =>
          Animated.sequence([
            Animated.parallel([
              timing(hop, -height, up, motion.ease.out),
              timing(stretch, twirl ? 1.14 : 1.1, up * 0.6, motion.ease.out),
              ...(twirl ? [timing(spin, side, up + down, motion.ease.inOut)] : []),
            ]),
            Animated.parallel([timing(hop, 0, down, motion.ease.in), timing(stretch, 1, down, motion.ease.inOut)]),
            timing(stretch, twirl ? 0.84 : 0.88, SQUASH.down, motion.ease.out),
            timing(stretch, 1, SQUASH.back, motion.ease.spring),
          ]),
        ),
      )
      // fast wiggle while it bounces, still for the twirl, then a smaller wiggle once it has landed
      const wiggleBeat = (BOUNCY_MS - 140) / 6
      const wiggleEnd = 60 + wiggleBeat * 5.6
      const swayPart = Animated.sequence([
        Animated.delay(60),
        ...[-1, 1, -1, 1, -1].map((dir) => timing(sway, dir * side, wiggleBeat, motion.ease.inOut)),
        timing(sway, 0, wiggleBeat * 0.6, motion.ease.out),
        Animated.delay(LANDINGS[2] + SQUASH.down - wiggleEnd), // waits out the twirl
        ...[-0.6, 0.6, -0.3].map((dir) => timing(sway, dir * side, 130, motion.ease.inOut)),
        timing(sway, 0, 140, motion.ease.spring),
      ])
      const shuffleBeat = (BOUNCY_MS - 220) / 4
      const shufflePart = Animated.sequence([
        Animated.delay(120),
        ...[-1, 1, -1].map((dir) => timing(shuffle, dir * side * SHUFFLE_PX, shuffleBeat, motion.ease.inOut)),
        timing(shuffle, 0, shuffleBeat, motion.ease.spring),
      ])
      return Animated.parallel([hops, swayPart, shufflePart])
    },
    [hop, stretch, sway, shuffle, spin],
  )

  const stop = useCallback(() => {
    running.current?.stop()
    clearTimeout(rest.current)
  }, [])

  // Dances round after round, with a short breather between, until stop() or unmount.
  // onRound is called as each round starts, for effects that go with it (notes, landing sparkles).
  const start = useCallback(
    (onRound) => {
      stop()
      const next = (n) => {
        onRound?.(n)
        running.current = round(n % 2 ? -1 : 1)
        running.current.start(({ finished }) => {
          if (finished) rest.current = setTimeout(() => next(n + 1), REST_MS)
        })
      }
      next(0)
    },
    [round, stop],
  )

  useEffect(() => stop, [stop])

  const rotate = sway.interpolate({ inputRange: [-1, 1], outputRange: [`-${SWAY_DEG}deg`, `${SWAY_DEG}deg`] })
  const twirl = spin.interpolate({ inputRange: [-1, 1], outputRange: ['-360deg', '360deg'] })
  return { start, stop, hop, stretch, shuffle, rotate, twirl }
}
