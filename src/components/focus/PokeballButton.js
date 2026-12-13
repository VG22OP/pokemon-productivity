import { useRef } from 'react'
import { Animated, Platform, StyleSheet, View } from 'react-native'
import { motion, pokeball } from '../../theme/tokens'
import { usePetOut } from '../../hooks/usePetOut'
import { setPetOut } from '../../services/petPresence'
import { AppText } from '../ui/AppText'
import { PokeBall, BUTTON_BALL_SIZE } from '../ui/PokeBall'
import { PressableScale } from '../ui/PressableScale'

// Focus screen header: takes the partner out of its Poké Ball to roam the screen (components/pet), or calls it
// back. In the desktop app it roams the whole desktop; in a browser, the window. There is no roaming pet on
// phones, so the button is web only.
//
// Solid maroon while the partner is inside (Take out), with a lighter ball on it so the ball stands out; a red
// outline while it is out (Return). The ball on it is where the partner is thrown from and recalled to: pressing it passes the ball's
// position on, so the thrown ball leaves from here and the recall beam comes back here (components/pet/BallThrow.js).
// Pressing it, the ball wobbles: a tilt one way, a bigger one back, a settle (each step on its own timing).
export function PokeballButton({ name }) {
  const { out, loaded } = usePetOut()
  const wobble = useRef(new Animated.Value(0)).current
  const ball = useRef(null)
  const anchor = useRef(null) // outside the press animation, so it never moves

  if (Platform.OS !== 'web') return null

  const onPress = () => {
    wobble.setValue(0)
    Animated.sequence([
      Animated.timing(wobble, { toValue: -1, duration: 90, easing: motion.ease.out, useNativeDriver: true }),
      Animated.timing(wobble, { toValue: 1.4, duration: 150, easing: motion.ease.inOut, useNativeDriver: true }),
      Animated.timing(wobble, { toValue: 0, duration: 260, easing: motion.ease.spring, useNativeDriver: true }),
    ]).start()
    setPetOut(!out, ballCentre(ball.current, anchor.current))
  }

  const label = out ? 'Return' : 'Take out'
  return (
    <View ref={anchor}>
      <PressableScale onPress={onPress} disabled={!loaded} label={out ? `Return ${name} to its Poké Ball` : `Take ${name} out of its Poké Ball`} scaleTo={0.94}>
        <View style={[styles.pill, out ? styles.outlined : styles.filled]}>
          <Animated.View ref={ball} style={{ width: BUTTON_BALL_SIZE, height: BUTTON_BALL_SIZE, alignItems: 'center', justifyContent: 'center', transform: [{ rotate: wobble.interpolate({ inputRange: [-1, 1], outputRange: ['-14deg', '14deg'] }) }] }}>
            <PokeBall size={BUTTON_BALL_SIZE} rim={out ? undefined : pokeball.white} light={!out} />
          </Animated.View>
          {/* as wide as the longer label in both states, so the ball never shifts when the label changes: the
              thrown and recalling balls are drawn exactly on top of it */}
          <View style={{ alignItems: 'center' }}>
            <AppText role="label" style={{ color: out ? pokeball.red : '#FFFFFF' }}>
              {label}
            </AppText>
            <View style={styles.sizer} aria-hidden>
              <AppText role="label">{out ? 'Take out' : 'Return'}</AppText>
            </View>
          </View>
        </View>
      </PressableScale>
    </View>
  )
}

// The ball's resting centre in page px, or null if it can't be measured. On the web a View is its DOM element.
// Pressing shrinks the button and wobbles the ball, so the ball's on-screen box is off while it is pressed: its
// layout offset inside the still anchor is used instead, since layout offsets ignore transforms.
function ballCentre(el, anchor) {
  if (!el || !anchor?.getBoundingClientRect) return null
  let x = el.offsetWidth / 2
  let y = el.offsetHeight / 2
  let node = el
  while (node && node !== anchor) {
    x += node.offsetLeft
    y += node.offsetTop
    node = node.offsetParent
  }
  if (node !== anchor) return null
  const a = anchor.getBoundingClientRect()
  return { x: a.left + x, y: a.top + y }
}

const styles = StyleSheet.create({
  // border + paddingLeft = (36 - BUTTON_BALL_SIZE) / 2: the ball is centred in the pill's round left end, as far
  // from the edge as from the top and bottom; the label side keeps a little more room
  pill: { flexDirection: 'row', alignItems: 'center', gap: 7, height: 36, paddingLeft: 6.5, paddingRight: 14, borderRadius: 18, borderWidth: 1.5 },
  filled: { backgroundColor: pokeball.maroon, borderColor: pokeball.maroonDeep },
  outlined: { backgroundColor: 'rgba(227, 53, 13, 0.12)', borderColor: pokeball.red },
  sizer: { height: 0, overflow: 'hidden', opacity: 0 },
})
