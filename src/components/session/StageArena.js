import { useCallback, useEffect, useRef, useState } from 'react'
import { Animated, View } from 'react-native'
import { useTheme } from '../../theme/ThemeContext'
import { motion } from '../../theme/tokens'
import { feedback } from '../../services/feedback'
import { isMegaForm } from '../../data/pokemon'
import { moveFor } from '../../data/moves'
import { PokemonSprite, spriteSize } from '../pokemon/PokemonSprite'
import { AttackEffect, ATTACK_MS } from '../pokemon/AttackEffect'
import { useVictoryDance, DANCE_MS, LANDINGS } from '../pokemon/useVictoryDance'
import { CheerNotes } from '../pokemon/CheerNotes'
import { Sparkles } from '../ui/Sparkles'

const CRY_AT = 320
const ATTACK_AT = 650
const FLOOR = 84 // px kept under the feet for the "X used Y!" box

// When the arena's opening performance (drop, attack, first round of the victory dance) is over, for whatever
// follows it. The dance itself keeps looping after that until the arena unmounts.
export const ARENA_SHOW_MS = ATTACK_AT + ATTACK_MS + DANCE_MS

// The centre of the Session-End Stage: the Pokémon drops onto a lit disc, calls out, fires its signature
// move across the middle of the screen, where it can't be missed, then celebrates until the stage closes:
// a looping victory dance (useVictoryDance) with music notes rising (CheerNotes) and a sparkle burst on each landing. The move and its animation come from the same table and component as the habitat
// (data/moves.js, AttackEffect). Every part runs on its own clock: the disc grows (300 ms), the body drops
// (380 ms spring) then squashes and settles, the ring breathes (1.8 s).
// width/height: the arena box in px · reduced: no attack, no dance, no breathing, just the Pokémon.
export function StageArena({ line, stage, width, height, reduced }) {
  const { h } = useTheme()
  const id = line.ids[stage]
  const mega = isMegaForm(line, stage)
  const size = spriteSize(id, Math.min(170, height * 0.5), undefined, true)
  const ground = height - FLOOR
  const left = Math.round(width * 0.3 - size.width / 2)
  const centreX = left + size.width / 2
  const disc = Math.max(size.width, size.height) * 1.5

  const drop = useRef(new Animated.Value(0)).current
  const squash = useRef(new Animated.Value(1)).current
  const grow = useRef(new Animated.Value(0)).current
  const breathe = useRef(new Animated.Value(0)).current
  const lungeX = useRef(new Animated.Value(0)).current
  const [attack, setAttack] = useState(null)
  const dance = useVictoryDance()
  const { start: startDance } = dance
  const [cheer, setCheer] = useState(0) // music notes: a new tune every round
  const [landing, setLanding] = useState(0) // sparkle burst: a new one on every landing
  const landingTimers = useRef([])
  const clearLandings = () => landingTimers.current.forEach(clearTimeout)
  // after the move: dance round after round for as long as the stage is up
  const done = useCallback(() => {
    setAttack(null)
    startDance(() => {
      clearLandings()
      setCheer((k) => k + 1)
      landingTimers.current = LANDINGS.slice(0, 3).map((at) => setTimeout(() => setLanding((k) => k + 1), at))
    })
  }, [startDance])
  useEffect(() => clearLandings, [])

  useEffect(() => {
    Animated.timing(grow, { toValue: 1, duration: 300, delay: 60, easing: motion.ease.out, useNativeDriver: true }).start()
    Animated.sequence([
      Animated.delay(150),
      Animated.timing(drop, { toValue: 1, duration: 380, easing: motion.ease.spring, useNativeDriver: true }),
      Animated.timing(squash, { toValue: 0.95, duration: 90, easing: motion.ease.out, useNativeDriver: true }),
      Animated.timing(squash, { toValue: 1, duration: 200, easing: motion.ease.spring, useNativeDriver: true }),
    ]).start()
    const cry = setTimeout(() => feedback.cry(id), CRY_AT)
    let fire = null
    let loop = null
    if (!reduced) {
      fire = setTimeout(() => {
        const mouthX = centreX + size.width * 0.3
        const reach = Math.max(80, width - mouthX - 12)
        const lungeDist = moveFor(line.type, stage).fx.kind === 'lunge' ? Math.max(0, Math.min(120, reach - 60)) : 0
        setAttack({ origin: { x: mouthX, y: ground - size.height * 0.55 }, reach, groundDy: size.height * 0.55, lungeDist })
        if (lungeDist) {
          Animated.sequence([
            Animated.timing(lungeX, { toValue: lungeDist, duration: 220, easing: motion.ease.out, useNativeDriver: true }),
            Animated.delay(260),
            Animated.timing(lungeX, { toValue: 0, duration: 420, easing: motion.ease.spring, useNativeDriver: true }),
          ]).start()
        }
      }, ATTACK_AT)
      loop = Animated.loop(
        Animated.sequence([
          Animated.timing(breathe, { toValue: 1, duration: 1800, easing: motion.ease.inOut, useNativeDriver: true }),
          Animated.timing(breathe, { toValue: 0, duration: 1800, easing: motion.ease.inOut, useNativeDriver: true }),
        ]),
      )
      loop.start()
    }
    return () => {
      clearTimeout(cry)
      clearTimeout(fire)
      loop?.stop()
    }
    // one performance per stage: the stage remounts for every session that ends
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <View style={{ width, height }} pointerEvents="none">
      <Animated.View
        style={{
          position: 'absolute',
          left: centreX - disc / 2,
          top: ground - size.height / 2 - disc / 2,
          width: disc,
          height: disc,
          borderRadius: disc / 2,
          backgroundColor: h.soft,
          opacity: grow,
          transform: [{ scale: grow.interpolate({ inputRange: [0, 1], outputRange: [0.85, 1] }) }],
        }}
      />
      <Animated.View
        style={{
          position: 'absolute',
          left: centreX - disc / 2,
          top: ground - size.height / 2 - disc / 2,
          width: disc,
          height: disc,
          borderRadius: disc / 2,
          borderWidth: 1.5,
          borderColor: h.accent,
          opacity: breathe.interpolate({ inputRange: [0, 1], outputRange: [0.25, 0.6] }),
          transform: [{ scale: breathe.interpolate({ inputRange: [0, 1], outputRange: [1, 1.06] }) }],
        }}
      />
      {/* contact shadow: grounds the drop */}
      <Animated.View
        style={{
          position: 'absolute',
          left: centreX - size.width * 0.35,
          top: ground - 6,
          width: size.width * 0.7,
          height: 12,
          borderRadius: 6,
          backgroundColor: 'rgba(0, 0, 0, 0.35)',
          // shrinks and fades while it is in the air
          opacity: dance.hop.interpolate({ inputRange: [-20, 0], outputRange: [0.55, 1], extrapolate: 'clamp' }),
          transform: [{ translateX: dance.shuffle }, { scaleX: dance.hop.interpolate({ inputRange: [-20, 0], outputRange: [0.7, 1], extrapolate: 'clamp' }) }],
        }}
      />
      <Animated.View
        style={{
          position: 'absolute',
          left,
          top: ground - size.height,
          width: size.width,
          height: size.height,
          opacity: drop,
          transformOrigin: 'bottom',
          transform: [
            { translateX: Animated.add(lungeX, dance.shuffle) },
            { translateY: Animated.add(drop.interpolate({ inputRange: [0, 1], outputRange: [-48, 0] }), dance.hop) },
            { rotate: dance.rotate },
            { rotateY: dance.twirl },
            { scaleY: Animated.multiply(squash, dance.stretch) },
          ],
        }}
      >
        <PokemonSprite id={id} fit={Math.min(170, height * 0.5)} flip grow />
      </Animated.View>
      {attack && (
        <View style={{ position: 'absolute', left, top: ground - size.height, width: size.width, height: size.height }}>
          <Sparkles count={mega ? 16 : 10} radius={Math.max(size.width, size.height) * 0.8} color={h.accent} />
        </View>
      )}
      {/* the celebration after the move: notes rise from its head, sparkles burst as it lands */}
      <View style={{ position: 'absolute', left, top: ground - size.height - 18, width: size.width, height: size.height }}>
        <CheerNotes playKey={cheer} width={size.width} color={h.accent} />
      </View>
      {landing > 0 && (
        <View style={{ position: 'absolute', left, top: ground - size.height * 0.6, width: size.width, height: size.height * 0.6 }}>
          <Sparkles playKey={landing} count={mega ? 12 : 8} radius={Math.max(size.width, size.height) * 0.6} color={h.accent} />
        </View>
      )}
      {attack && (
        <AttackEffect line={line} stage={stage} origin={attack.origin} dir={1} reach={attack.reach} groundDy={attack.groundDy} lungeDist={attack.lungeDist} mega={mega} onDone={done} />
      )}
    </View>
  )
}
