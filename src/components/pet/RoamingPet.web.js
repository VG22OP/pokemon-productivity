import { useCallback, useEffect, useRef, useState } from 'react'
import { Animated, View } from 'react-native'
import { Asset } from 'expo-asset'
import { useTheme } from '../../theme/ThemeContext'
import { TapBurst, tapReaction } from '../pokemon/TapBurst'
import { Aura, Zzz } from '../pokemon/HabitatFx'
import { usePetTap } from './usePetTap'
import { feedback } from '../../services/feedback'
import { setPetRect } from '../../services/desktopShell'
import { usePokemon } from '../../hooks/usePokemon'
import { usePetScale } from '../../hooks/usePetScale'
import { useLayout } from '../../hooks/useLayout'
import { useGame } from '../../store/game'
import { sprite } from '../../data/sprites'
import { spriteSize } from '../pokemon/PokemonSprite'
import { poseFor, walksIn, nextMove, stepX, clampX, attackDir, standByMove, standByStep, STANDBY_SPEED, petIdleMs } from '../../logic/pet'
import { usePetStandBy, savedStandBy } from './usePetStandBy'
import { megaStatus } from '../../logic/rules'
import { PetAttack, bandFor, ATTACK_MS } from './PetAttack'
import { usePetDrag, playOnce, savedLift, HOP } from './usePetDrag'
import { BallOut, BallRecall, OPEN_MS, BEAM_MS, CATCH_MS } from './BallThrow'

// A partner that walks along the bottom of the browser window (or, in the desktop shell, of the screen).
// Web only. It can be picked up and carried anywhere (usePetDrag); put down, it walks on at that height.
// It reacts like the partner on the Focus screen: a tap plays its sound, cry and type burst (usePetTap), five
// taps in a row make it use its special attack (PetAttack). While a focus session runs it walks inside the
// same breathing training aura; on a break it lies still and sleeps, with the same drifting Z z z. It comes out of its Poké Ball and goes back in with PetPresence.
//
// Performance: position changes every frame, so it is written straight to the element's transform from a
// requestAnimationFrame loop. React never re-renders for movement; it only renders when the species or the
// pose changes. While it rests between walks the loop sleeps until the next one (petIdleMs); anything that moves the
// pet from outside the loop (a drag, stand-by) calls walk.current.wake(). It also stops while the tab is hidden.
// Only the sprite itself takes clicks.
//
// Motion is split into parts that run on their own clocks so it never repeats visibly:
//   walk (JS, per frame) · rest between walks (random 1.5-5 s) · hop (random every 6-14 s) ·
//   dangle while carried · settle squash when put down · bob while training / breathing while napping.
const FIT = 84 // px box the sprite is fitted into, at normal size
const MAX_UPSCALE = 2 // small sprites are enlarged at most this much, at normal size
const BOTTOM_TAB_BAR = 84 // keeps it above the bottom tab bar (phone and tablet layouts)
const BOTTOM_RAIL = 16 // desktop: no bar at the bottom, so it walks along the window's edge
const STYLE_ID = 'pet-keyframes'
const CSS = `
@keyframes pet-hop{0%{transform:translateY(0)}35%{transform:translateY(-22px)}60%{transform:translateY(0)}78%{transform:translateY(-6px)}100%{transform:translateY(0)}}
@keyframes pet-bob{0%,100%{transform:translateY(0)}50%{transform:translateY(-5px)}}
@keyframes pet-breathe{0%,100%{transform:scale(1,1)}50%{transform:scale(1.03,0.97)}}
@keyframes pet-dangle{0%,100%{transform:rotate(-7deg)}50%{transform:rotate(7deg)}}
@keyframes pet-settle{0%{transform:scale(1.1,0.88)}50%{transform:scale(0.97,1.04)}100%{transform:scale(1,1)}}
@keyframes pet-emerge{0%{transform:scale(0)}55%{transform:scale(1.14)}78%{transform:scale(0.95)}100%{transform:scale(1)}}
@keyframes pet-emerge-glow{0%,35%{filter:brightness(0) invert(1)}100%{filter:none}}
@keyframes pet-recall{0%{transform:scale(1)}30%{transform:scale(1.06,0.94)}100%{transform:scale(0)}}
@keyframes pet-recall-glow{0%{filter:none}40%,100%{filter:brightness(0) invert(1) sepia(1) saturate(30) hue-rotate(-35deg)}}
@keyframes pet-flash{0%{transform:scale(0.2);opacity:0.9}100%{transform:scale(1.9);opacity:0}}
@keyframes pet-spot-grow{0%{transform:scaleX(0.2)}70%{transform:scaleX(1.12)}100%{transform:scaleX(1)}}
@keyframes pet-spot-glow{0%{opacity:0}30%{opacity:0.9}100%{opacity:0.45}}
@media (prefers-reduced-motion: reduce){.pet-body,.pet-pop,.pet-glow,.pet-flash,.pet-spot{animation:none!important}}`

// Coming out of the Poké Ball and going back in: three parts on their own clocks (size, light, flash ring).
// thrown: the Poké Ball button was used, so BallThrow.js draws the ball: the pet waits for the ball to open
// (OPEN_MS) before it comes out, and for the beam to reach it (BEAM_MS) before it turns to light; the ball's own
// flash and the beam replace the flash ring.
function presenceFx(presence, thrown) {
  const wait = presence === 'arriving' && thrown ? OPEN_MS : presence === 'leaving' && thrown ? BEAM_MS : 0
  if (presence === 'arriving')
    return { pop: `pet-emerge 560ms cubic-bezier(.3,.7,.4,1) ${wait}ms both`, glow: `pet-emerge-glow 760ms ease-out ${wait}ms both`, flash: thrown ? null : 'pet-flash 520ms ease-out both' }
  if (presence === 'leaving')
    return { pop: `pet-recall 440ms cubic-bezier(.5,0,.75,0) ${wait}ms both`, glow: `pet-recall-glow 260ms ease-out ${wait}ms both`, flash: thrown ? null : 'pet-flash 400ms ease-out 120ms both' }
  return { pop: 'none', glow: 'none', flash: null }
}
const MIN_SLEEP_MS = 50 // shorter rests are not worth stopping the loop for
const CRY_DELAY = 220 // ms: it calls out as it lands
const THROW_REACH = 180 // px: how far out from the button the ball is thrown

const reducedMotion = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches

// bottom: px from the bottom of the window; by default it clears the app's tab bar when one is showing.
// presence / announce / onArrived / onGone: coming out of the Poké Ball and going back in (PetPresence).
// ball: where the Poké Ball button's ball is, when it was used for this change: thrown from, recalled into.
export function RoamingPet({ bottom, presence = 'here', announce = false, ball = null, onArrived, onGone } = {}) {
  const { spriteId, name, line, stage } = usePokemon()
  const mega = useGame((s) => megaStatus(s.partner).active)
  const { h, c } = useTheme()
  const mode = useGame((s) => s.timer.mode)
  const running = useGame((s) => s.timer.running)
  const pose = poseFor({ mode, running })
  const { rail } = useLayout()
  const outer = useRef(null)
  const body = useRef(null)
  const facing = useRef(null) // the wrapper flipped to face the way it walks
  // lift: px above the lowest line, where it was last put down (remembered on this screen)
  const walk = useRef(null)
  // standBy / anchor / side: planted in one spot, pacing a step out and back (usePetStandBy)
  if (!walk.current) walk.current = { x: 40, lift: savedLift(), dragging: false, target: 40, dir: 1, restUntil: 0, hopAt: 0, standBy: savedStandBy(), anchor: 40, side: 1 }

  useEffect(() => {
    if (document.getElementById(STYLE_ID)) return
    const el = document.createElement('style')
    el.id = STYLE_ID
    el.textContent = CSS
    document.head.appendChild(el)
  }, [])

  // Settings > Desktop pet > Size: both the box and the upscale limit grow, so small sprites grow too
  const scale = usePetScale()
  const size = spriteId ? spriteSize(spriteId, FIT * scale, MAX_UPSCALE * scale) : { width: 0, height: 0 }
  const ground = bottom ?? (rail ? BOTTOM_RAIL : BOTTOM_TAB_BAR)

  // Thrown from the Poké Ball button: the ball is lobbed out towards the middle of the screen, and the pet stays
  // where it lands until it is out.
  // Recalled into it: it stands still while the beam takes it. Both are placed once, when the change starts.
  const thrown = !!ball && !!spriteId
  const placed = useRef(null)
  if (thrown && placed.current !== presence && (presence === 'arriving' || presence === 'leaving')) {
    placed.current = presence
    const w = walk.current
    if (presence === 'arriving') {
      const toward = ball.x < window.innerWidth / 2 ? 1 : -1
      const reach = Math.min(THROW_REACH, window.innerWidth * 0.3)
      w.x = clampX(ball.x + toward * reach - size.width / 2, window.innerWidth, size.width)
    }
    w.target = w.x
    w.restUntil = performance.now() + (presence === 'arriving' ? OPEN_MS + 1200 : CATCH_MS + 1000)
  }
  const feetY = typeof window !== 'undefined' ? window.innerHeight - ground - walk.current.lift : 0
  const petSpot = { x: walk.current.x + size.width / 2, feet: feetY, centre: feetY - size.height / 2 }
  const idle = { train: 'pet-bob 560ms ease-in-out infinite', nap: 'pet-breathe 4200ms ease-in-out infinite', wander: 'none' }[pose]
  // five taps in a row: its special attack, fired from its mouth toward the open side of the screen
  const [attack, setAttack] = useState(null)
  const startAttack = useCallback(() => {
    const w = walk.current
    const width = window.innerWidth
    const dir = attackDir(w.x, size.width, width)
    const top = window.innerHeight - ground - size.height - w.lift
    const mouthX = w.x + size.width / 2 + dir * size.width * 0.3
    const band = bandFor(w.x + size.width / 2, width)
    w.dir = dir
    w.target = w.x
    w.restUntil = performance.now() + ATTACK_MS // it stands its ground while the move plays
    feedback.cry(spriteId)
    playOnce(body.current, HOP, idle)
    setAttack({
      band,
      origin: { x: mouthX, y: top + size.height * 0.45 },
      dir,
      reach: Math.max(40, dir > 0 ? band.left + band.width - mouthX - 12 : mouthX - band.left - 12),
      groundDy: size.height * 0.55,
    })
  }, [size.width, size.height, ground, spriteId, idle])
  const endAttack = useCallback(() => setAttack(null), [])

  const tap = usePetTap({ type: line?.type, id: spriteId, body, idle, busy: !!attack, onSpecial: startAttack })
  const drag = usePetDrag({ walk, body, size, bottom: ground, idle, onTap: tap.onTap })
  const { standBy, onContextMenu } = usePetStandBy({ walk, body, idle })

  // a change made now is heard: its cry as it comes out, the ball's click as it goes back
  useEffect(() => {
    if (!announce || !spriteId) return
    // thrown: it calls out as it leaves the opened ball, and the click comes as the ball catches it
    const at = presence === 'arriving' ? CRY_DELAY + (thrown ? OPEN_MS : 0) : presence === 'leaving' && thrown ? CATCH_MS : 0
    const sound = presence === 'arriving' ? () => feedback.cry(spriteId) : presence === 'leaving' ? () => feedback.catch() : null
    if (!sound) return
    const t = setTimeout(sound, at)
    return () => clearTimeout(t)
  }, [presence, announce, spriteId, thrown])

  useEffect(() => {
    const el = outer.current
    if (!el || !spriteId) return
    const w = walk.current
    let frame = 0
    let last = performance.now()
    let sleep = null
    const still = reducedMotion()

    const place = () => {
      el.style.transform = `translate3d(${w.x}px,${-w.lift}px,0)`
      if (facing.current) facing.current.style.transform = w.dir < 0 ? 'scaleX(1)' : 'scaleX(-1)' // sprites face left by default
    }
    const walkOn = (now, dt, width) => {
      if (now >= w.restUntil) {
        const s = stepX(w.x, w.target, dt, w.standBy ? STANDBY_SPEED : undefined)
        w.x = s.x
        w.dir = s.dir
        if (s.arrived) {
          if (w.standBy) {
            const next = standByMove(Math.random, w.x, w.anchor, w.side, standByStep(size.width), width, size.width)
            w.target = next.target
            w.side = next.side
            w.restUntil = now + next.restMs
          } else {
            const next = nextMove(Math.random, w.x, width, size.width)
            w.target = next.target
            w.restUntil = now + next.restMs
          }
        }
      }
      if (now >= w.hopAt) {
        playOnce(body.current, HOP, idle)
        w.hopAt = now + 6000 + Math.random() * 8000
      }
    }
    const tick = (now) => {
      const dt = Math.min(64, now - last)
      last = now
      const width = window.innerWidth
      if (!w.dragging) {
        // stay on screen after the window is resized
        w.x = clampX(w.x, width, size.width)
        w.lift = Math.min(w.lift, Math.max(0, window.innerHeight - ground - size.height))
        w.anchor = clampX(w.anchor, width, size.width)
        if (walksIn(pose) && !still) walkOn(now, dt, width)
      } else {
        w.anchor = w.x // carried while standing by: it is planted again where it is put down
      }
      place()
      // the desktop shell takes clicks only over the pet (services/desktopShell.js)
      setPetRect({ x: w.x, y: window.innerHeight - ground - size.height - w.lift, w: size.width, h: size.height })
      const idleMs = petIdleMs(w, now, walksIn(pose) && !still)
      if (idleMs <= MIN_SLEEP_MS) frame = requestAnimationFrame(tick)
      else if (idleMs !== Infinity) sleep = setTimeout(wake, idleMs)
    }
    const stop = () => {
      cancelAnimationFrame(frame)
      clearTimeout(sleep)
    }
    const wake = () => {
      stop()
      last = performance.now()
      frame = requestAnimationFrame(tick)
    }
    const onVisibility = () => (document.hidden ? stop() : wake())
    w.wake = wake
    w.hopAt = performance.now() + 4000
    document.addEventListener('visibilitychange', onVisibility)
    window.addEventListener('resize', wake) // keep it on screen
    wake()
    return () => {
      stop()
      w.wake = null
      document.removeEventListener('visibilitychange', onVisibility)
      window.removeEventListener('resize', wake)
      setPetRect(null, true)
    }
  }, [spriteId, pose, size.width, size.height, ground, idle])

  if (!spriteId) return null
  const s = sprite(spriteId)
  const asleep = pose === 'nap' && s.sleep
  // a bundled require() -> its URL (react-native-web has no Image.resolveAssetSource)
  const uri = Asset.fromModule(asleep ? s.sleep : s.src).uri
  const still = reducedMotion()
  const fxBox = { position: 'absolute', left: 0, top: 0, width: size.width, height: size.height, pointerEvents: 'none' }
  const fx = presenceFx(presence, thrown)
  const inBall = presence === 'arriving' && thrown // still inside the thrown ball: nothing of it shows yet
  const ring = Math.max(size.width, size.height) * 1.1
  const onPopEnd = (e) => {
    if (e.target !== e.currentTarget) return // a hop or squash on the body inside
    if (e.animationName === 'pet-emerge') onArrived?.()
    if (e.animationName === 'pet-recall' && !thrown) onGone?.() // thrown: gone once its light reaches the ball
  }

  return (
    <>
    <div
      ref={outer}
      aria-hidden="true"
      style={{ position: 'fixed', left: 0, top: 'auto', bottom: ground, width: size.width, height: size.height, zIndex: 20, pointerEvents: 'none', willChange: 'transform', overflow: 'visible' }}
    >
      {/* behind the sprite: the training aura, as on the Focus screen */}
      {pose === 'train' && !still && !inBall && (
        <View style={fxBox}>
          <Aura size={Math.max(size.width, size.height) * 1.25} color={h.accent} />
        </View>
      )}
      {/* standing by: a small spot under its feet shows it is planted; it grows out and then dims, on two clocks */}
      {standBy && !inBall && presence !== 'leaving' && (
        <div
          className="pet-spot"
          style={{ position: 'absolute', left: size.width * 0.15, bottom: -4, width: size.width * 0.7, height: 8, borderRadius: '50%', border: `2px solid ${h.accent}`, opacity: 0.45, pointerEvents: 'none', animation: 'pet-spot-grow 320ms cubic-bezier(.3,.7,.4,1) both, pet-spot-glow 900ms ease-out both' }}
        />
      )}
      {/* the Poké Ball's flash, as it comes out or goes back */}
      {fx.flash && (
        <div
          key={presence}
          className="pet-flash"
          style={{ position: 'absolute', left: (size.width - ring) / 2, top: (size.height - ring) / 2, width: ring, height: ring, borderRadius: '50%', border: `3px solid ${presence === 'leaving' ? c.danger : '#FFFFFF'}`, boxShadow: `0 0 18px ${presence === 'leaving' ? c.danger : '#FFFFFF'}`, animation: fx.flash, pointerEvents: 'none' }}
        />
      )}
      <div ref={facing} style={{ position: 'relative', width: '100%', height: '100%', transformOrigin: '50% 100%' }}>
        {/* coming out / going back: size and light on their own clocks */}
        <div className="pet-pop" onAnimationEnd={onPopEnd} style={{ width: '100%', height: '100%', transformOrigin: '50% 100%', animation: fx.pop }}>
          <div className="pet-glow" style={{ width: '100%', height: '100%', animation: fx.glow }}>
            <div
              ref={body}
              className="pet-body"
              title={`${name}: drag to move · right-click to ${standBy ? 'let it roam' : 'stand by'}`}
              {...drag}
              onContextMenu={onContextMenu}
              style={{ width: '100%', height: '100%', animation: idle, transformOrigin: '50% 100%', pointerEvents: presence === 'leaving' ? 'none' : 'auto', cursor: 'grab', touchAction: 'none', userSelect: 'none' }}
            >
              {/* the body's own reaction to a tap (shake, stomp, fade...), layered on the hop */}
              <Animated.View style={[{ width: size.width, height: size.height, transformOrigin: 'bottom', pointerEvents: 'none' }, line ? tapReaction(line.type, tap.react) : null]}>
                <img src={uri} width={size.width} height={size.height} alt="" draggable={false} style={{ display: 'block', imageRendering: 'auto', pointerEvents: 'none' }} />
              </Animated.View>
            </div>
          </div>
        </div>
      </div>
      {/* asleep on a break: the Focus screen's drifting Z z z, never mirrored when it turns */}
      {pose === 'nap' && !still && presence !== 'leaving' && !inBall && (
        <View style={fxBox}>
          <Zzz color={h.accentInk} />
        </View>
      )}
      {/* in front: the tap burst (water spray and splash, flames, bolts...) */}
      {tap.tapKey > 0 && line && (
        <View style={fxBox}>
          <TapBurst type={line.type} playKey={tap.tapKey} width={size.width} height={size.height} />
        </View>
      )}
    </div>
    {/* outside the moving box: a transformed parent would pin a fixed layer to the pet instead of the window */}
    {attack && line && <PetAttack attack={attack} line={line} stage={stage} mega={mega} onDone={endAttack} />}
    {/* the Poké Ball from the button: thrown out to where it lands, or catching it back */}
    {presence === 'arriving' && thrown && <BallOut from={ball} to={{ x: petSpot.x, y: petSpot.feet }} />}
    {presence === 'leaving' && thrown && <BallRecall ball={ball} pet={{ x: petSpot.x, y: petSpot.centre }} onDone={onGone} />}
    </>
  )
}
