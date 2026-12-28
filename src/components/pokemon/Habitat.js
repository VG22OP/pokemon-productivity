import { useCallback, useEffect, useRef, useState } from 'react'
import { Animated, Easing, Pressable, View } from 'react-native'
import { useReducedMotion } from '../../hooks/useReducedMotion'
import { useTheme } from '../../theme/ThemeContext'
import { motion } from '../../theme/tokens'
import { positionAt, standAt, steps, walkTo } from '../../logic/walk'
import { feedback } from '../../services/feedback'
import { Sparkles } from '../ui/Sparkles'
import { PokemonSprite, spriteSize } from './PokemonSprite'
import { AttackEffect } from './AttackEffect'
import { moveFor } from '../../data/moves'
import { Aura, Hill, Zzz } from './HabitatFx'
import { TapBurst, tapReaction, tapHops } from './TapBurst'

// Four discrete walk poses stepped like a hand-drawn cycle: contact, lift-left, pass, lift-right.
// Stepped on purpose; tweening would read as floating.
const WALK = [
  { y: 0, r: 0, sy: 1 },
  { y: -4, r: -3, sy: 1.03 },
  { y: 0, r: 0, sy: 0.97 },
  { y: -4, r: 3, sy: 1.03 },
]
const STEP_Y = steps(WALK.map((p) => p.y))
const STEP_ROTATE = steps(WALK.map((p) => `${p.r}deg`))
const STEP_SQUASH = steps(WALK.map((p) => p.sy))
const EDGE = 20

// How the partner behaves, by what the timer is doing:
// idle: calm wander. training (focus running): sprint, tricks, aura. resting (break running): nap.
const PACE = {
  idle: { speed: 46, wait: [2000, 5000], frameMs: 110 },
  training: { speed: 120, wait: [250, 800], frameMs: 70 },
}

const rand = (a, b) => a + Math.random() * (b - a)

// Everything that moves runs on the phone's animation thread: a walking Pokémon never re-renders this component.
// gauge: an element shown over the head while a timer is in progress (focus/SessionGauge.js). It counts by itself.
// topClear: px at the top kept free for the overlaid header (status bar + date/streak row).
// reactKey: a focus session just ended: it hops and cheers before it attacks.
// asleep is derived from `activity`: a break (timer mode short/long) is 'resting', and a resting Pokémon
// is drawn from its closed-eye sprite, so the eyes follow the timer mode and cannot disagree with it.
export function Habitat({ line, stage, height, attackKey, levelKey, reactKey, activity = 'idle', gauge, topClear = 0, children }) {
  const { h } = useTheme()
  const reduced = useReducedMotion()
  const id = line.ids[stage]
  const [width, setWidth] = useState(0)
  // The Pokémon fits between the ground line and the header, leaving ~44px for the head gauge.
  const fit = Math.max(72, Math.min(height * 0.5, 300, height * 0.76 - topClear - 44))
  const size = spriteSize(id, fit, undefined, true)
  const ground = height * 0.24 // feet line, measured from the bottom

  const x = useRef(new Animated.Value(0)).current
  const leg = useRef(standAt(0)) // the walk in progress, or where it stands (logic/walk.js)
  const step = useRef(new Animated.Value(0)).current // 0..WALK.length through the walk cycle
  const hop = useRef(new Animated.Value(0)).current
  const spin = useRef(new Animated.Value(0)).current
  const doze = useRef(new Animated.Value(0)).current
  const react = useRef(new Animated.Value(1)).current
  const [tapKey, setTapKey] = useState(0)
  const [facing, setFacing] = useState(-1) // sprites face left by default
  const [walking, setWalking] = useState(false)
  const [attack, setAttack] = useState(null)
  const [burst, setBurst] = useState(0)
  const busy = useRef(false)
  const alive = useRef(true)
  const timer = useRef(null)
  const mode = useRef(activity)
  const lastAttack = useRef(attackKey)
  const lastLevel = useRef(levelKey)
  const lastReact = useRef(reactKey)
  const lungeX = useRef(new Animated.Value(0)).current
  const asleep = activity === 'resting'
  // A Mega form is always charged up: a standing aura and frequent sparkles, stronger still while training.
  const mega = !!line.mega && stage >= line.stages.length
  mode.current = activity

  const xNow = useCallback(() => positionAt(leg.current, Date.now(), motion.ease.inOut), [])

  // stop where it is now
  const halt = useCallback(() => {
    const at = xNow()
    leg.current = standAt(at)
    x.stopAnimation()
    x.setValue(at)
  }, [x, xNow])

  useEffect(() => {
    if (!width) return
    const middle = (width - size.width) / 2
    leg.current = standAt(middle)
    x.setValue(middle)
  }, [width, size.width, x])

  // walk cycle frames, faster while training
  useEffect(() => {
    if (!walking) return
    const { frameMs } = PACE[activity === 'training' ? 'training' : 'idle']
    step.setValue(0)
    const cycle = Animated.loop(Animated.timing(step, { toValue: WALK.length, duration: frameMs * WALK.length, easing: Easing.linear, useNativeDriver: true }))
    cycle.start()
    return () => {
      cycle.stop()
      step.setValue(0)
    }
  }, [walking, activity, step])

  const jump = useCallback(
    (amount = 1) =>
      new Promise((done) =>
        Animated.sequence([
          Animated.timing(hop, { toValue: amount, duration: 150, easing: motion.ease.out, useNativeDriver: true }),
          Animated.timing(hop, { toValue: 0, duration: 300, easing: motion.ease.spring, useNativeDriver: true }),
        ]).start(done),
      ),
    [hop],
  )

  // training tricks after each sprint: a triple hop or a full 3D spin
  const trick = useCallback(async () => {
    if (Math.random() < 0.5) {
      await jump(1.2)
      await jump(0.8)
      await jump(1.5)
    } else {
      spin.setValue(0)
      await new Promise((done) => Animated.timing(spin, { toValue: 1, duration: 520, easing: motion.ease.inOut, useNativeDriver: true }).start(done))
    }
  }, [jump, spin])

  const roam = useCallback(() => {
    if (!width || reduced || !alive.current) return
    clearTimeout(timer.current)
    const pace = PACE[mode.current === 'training' ? 'training' : 'idle']
    timer.current = setTimeout(() => {
      if (busy.current || mode.current === 'resting') return roam()
      const p = PACE[mode.current === 'training' ? 'training' : 'idle']
      const min = EDGE
      const max = width - size.width - EDGE
      let target = rand(min, max)
      const from = xNow()
      if (Math.abs(target - from) < 40) target = from > width / 2 ? min + 10 : max - 10
      setFacing(target > from ? 1 : -1)
      setWalking(true)
      const walk = walkTo(from, target, p.speed, Date.now())
      leg.current = walk
      Animated.timing(x, {
        toValue: target,
        duration: walk.duration,
        easing: motion.ease.inOut,
        useNativeDriver: true,
      }).start(async ({ finished }) => {
        if (!alive.current) return
        setWalking(false)
        if (finished && leg.current === walk) leg.current = standAt(target)
        if (finished && mode.current === 'training' && Math.random() < 0.7) await trick()
        roam()
      })
    }, rand(...pace.wait))
  }, [width, size.width, reduced, x, xNow, trick])

  useEffect(() => {
    alive.current = true
    roam()
    return () => {
      alive.current = false
      clearTimeout(timer.current)
      x.stopAnimation()
    }
  }, [roam, x])

  // switching activity: stop a walk in progress so the new pace takes over at once
  useEffect(() => {
    halt()
    roam()
  }, [activity, roam, halt])

  // training sparkles every few seconds
  useEffect(() => {
    if ((activity !== 'training' && !(mega && activity !== 'resting')) || reduced) return
    const iv = setInterval(() => setBurst((b) => b + 1), mega ? 2200 : 4500)
    return () => clearInterval(iv)
  }, [activity, reduced, mega])

  // resting: slow, deep breathing
  useEffect(() => {
    if (activity !== 'resting' || reduced) return
    const l = Animated.loop(
      Animated.sequence([
        Animated.timing(doze, { toValue: 1, duration: 1800, easing: motion.ease.inOut, useNativeDriver: true }),
        Animated.timing(doze, { toValue: 0, duration: 1800, easing: motion.ease.inOut, useNativeDriver: true }),
      ]),
    )
    l.start()
    return () => {
      l.stop()
      doze.setValue(0)
    }
  }, [activity, reduced, doze])

  // session complete: stop, face the open side, attack
  useEffect(() => {
    if (attackKey === undefined || attackKey === lastAttack.current || !width) return
    lastAttack.current = attackKey
    busy.current = true
    feedback.cry(id) // it calls out its own cry as it attacks
    halt()
    setWalking(false)
    const at = xNow()
    const dir = at + size.width / 2 < width / 2 ? 1 : -1
    setFacing(dir)
    const mouthX = at + size.width / 2 + dir * size.width * 0.3
    const reach = dir > 0 ? width - mouthX - 12 : mouthX - 12
    // a lunging move (Iron Tail, Bite…) carries the Pokémon forward and back; the mark lands in front of it
    const lungeDist = moveFor(line.type, stage).fx.kind === 'lunge' ? Math.max(0, Math.min(120, reach - 60)) : 0
    setAttack({ origin: { x: mouthX, y: height - ground - size.height * 0.55 }, dir, reach, groundDy: size.height * 0.55, lungeDist })
    if (lungeDist) {
      Animated.sequence([
        Animated.timing(lungeX, { toValue: dir * lungeDist, duration: 220, easing: motion.ease.out, useNativeDriver: true }),
        Animated.delay(260),
        Animated.timing(lungeX, { toValue: 0, duration: 420, easing: motion.ease.spring, useNativeDriver: true }),
      ]).start()
    }
  }, [attackKey, width, size, height, ground, halt, xNow, line.type, stage, lungeX, id])

  useEffect(() => {
    if (levelKey === undefined || levelKey === lastLevel.current) return
    lastLevel.current = levelKey
    setBurst((b) => b + 1)
    jump(1.3)
  }, [levelKey, jump])

  // session complete: before the attack it hops and sparkles (its cry comes with the attack)
  useEffect(() => {
    if (reactKey === undefined || reactKey === lastReact.current) return
    lastReact.current = reactKey
    if (mode.current === 'resting') return
    setBurst((b) => b + 1)
    jump(1.2).then(() => jump(0.7))
  }, [reactKey, jump])

  const onAttackDone = useCallback(() => {
    setAttack(null)
    busy.current = false
  }, [])

  // Tap: cry, a type-flavoured particle burst, and the body's own reaction (hop / shake / stomp / fade).
  const onTap = () => {
    feedback.poke(line.type, id)
    setTapKey((k) => k + 1)
    react.setValue(0)
    Animated.timing(react, { toValue: 1, duration: 520, easing: motion.ease.out, useNativeDriver: true }).start()
    if (tapHops(line.type)) jump()
  }

  const big = Math.max(size.width, size.height)

  return (
    <View
      onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
      style={{ height, backgroundColor: h.disc, overflow: 'hidden', borderBottomLeftRadius: 28, borderBottomRightRadius: 28 }}
    >
      <Hill width={width} top={height - ground - 26} />

      {children}

      {width > 0 && (
        <Animated.View style={{ position: 'absolute', left: 0, bottom: ground, width: size.width, height: size.height, transform: [{ translateX: x }] }}>
          {(activity === 'training' || (mega && !asleep)) && !reduced && <Aura size={big * (mega ? 1.5 : 1.25)} color={h.accent} />}
          {gauge && (
            <View style={{ position: 'absolute', bottom: size.height + 14, left: -40, right: -40, alignItems: 'center' }}>
              {gauge}
            </View>
          )}
          <Pressable onPress={onTap} accessibilityRole="button" accessibilityLabel={`${line.names[stage]}. Tap to hear its cry.`} hitSlop={12}>
            <Animated.View
              style={{
                transformOrigin: 'bottom',
                transform: [
                  { perspective: 600 },
                  { translateX: lungeX },
                  { translateY: hop.interpolate({ inputRange: [0, 1], outputRange: [0, -26] }) },
                  { translateY: step.interpolate(STEP_Y) },
                  { rotate: step.interpolate(STEP_ROTATE) },
                  { rotateY: spin.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '360deg'] }) },
                  { scaleY: step.interpolate(STEP_SQUASH) },
                  { scaleY: doze.interpolate({ inputRange: [0, 1], outputRange: [1, 0.95] }) },
                ],
              }}
            >
              <Animated.View style={[{ transformOrigin: 'bottom' }, tapReaction(line.type, react)]}>
                <PokemonSprite id={id} fit={fit} flip={facing > 0} grow asleep={asleep} />
              </Animated.View>
            </Animated.View>
          </Pressable>
          {tapKey > 0 && <TapBurst type={line.type} playKey={tapKey} width={size.width} height={size.height} />}
          {activity === 'resting' && !reduced && <Zzz color={h.accentInk} />}
          {burst > 0 && <Sparkles key={burst} playKey={burst} count={mega ? 16 : activity === 'training' ? 8 : 12} radius={big * (mega ? 0.95 : 0.75)} color={h.accent} />}
        </Animated.View>
      )}

      {attack && (
        <AttackEffect line={line} stage={stage} origin={attack.origin} dir={attack.dir} reach={attack.reach} groundDy={attack.groundDy} lungeDist={attack.lungeDist} mega={mega} onDone={onAttackDone} />
      )}
    </View>
  )
}
