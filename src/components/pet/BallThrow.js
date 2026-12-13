import { useEffect, useRef } from 'react'
import { PokeBall, BUTTON_BALL_SIZE } from '../ui/PokeBall'
import { pokeball } from '../../theme/tokens'

// The roaming pet's Poké Ball (web only: drawn by RoamingPet.web.js, in page px, on a fixed layer).
//
//   BallOut     taking it out: the ball is thrown from the Take out button, arcs down to the ground, bounces,
//               wobbles, and bursts open; the pet comes out of the flash (RoamingPet delays its own emerge
//               animation by OPEN_MS).
//   BallRecall  calling it back: the Return button's ball comes alive (drawn exactly on top of it, at its size)
//               and fires a red beam at the pet; the pet
//               turns red and shrinks (RoamingPet, delayed by BEAM_MS), becomes a ball of light, flies back along
//               the beam's path into the ball, which snaps shut and wobbles. onDone when it is all over.
//
// Every part has its own element and its own clock (flight across, the arc, the spin, the squash, the shadow,
// the flash), so it reads as a throw rather than one sliding picture. Built with the Web Animations API because
// the start and end points are only known at run time.

const R = 13 // ball radius in flight, px
const ON_BUTTON = BUTTON_BALL_SIZE / (R * 2) // the scale at which it sits exactly on the button's own ball
export const OPEN_MS = 1650 // thrown: when the ball bursts open and the pet starts to come out
export const BEAM_MS = 240 // recalled: when the beam has reached the pet and it starts to turn into light
export const CATCH_MS = 1150 // recalled: when the light reaches the ball
const RECALL_MS = 1650 // recalled: everything is over

// Keyframes from steps given in ms: [{ at, ...style, easing }] -> element.animate keyframes and duration.
function timeline(steps) {
  const total = steps[steps.length - 1].at
  return [steps.map(({ at, ...frame }) => ({ ...frame, offset: total ? at / total : 0 })), total]
}
// fill 'forwards' for a part that follows another on the same element: 'both' would hold its first frame
// during its delay and cover the part before it.
function play(el, steps, delay = 0, fill = 'both') {
  if (!el?.animate) return null
  const [frames, duration] = timeline(steps)
  return el.animate(frames, { duration, delay, fill })
}

// An arc from a to b: across at an even pace, up then down under gravity, peaking `lift` px above the higher end.
function arc(xEl, yEl, a, b, ms, lift, delay = 0) {
  const peak = Math.max(R + 4, Math.min(a.y, b.y) - lift)
  const up = a.y < b.y ? 0.28 : 0.6 // the peak comes early when throwing downwards
  return [
    play(xEl, [{ at: 0, transform: `translateX(${a.x}px)`, easing: 'cubic-bezier(.35,.1,.55,1)' }, { at: ms, transform: `translateX(${b.x}px)` }], delay),
    play(
      yEl,
      [
        { at: 0, transform: `translateY(${a.y}px)`, easing: 'cubic-bezier(.2,.7,.4,1)' },
        { at: ms * up, transform: `translateY(${peak}px)`, easing: 'cubic-bezier(.6,0,.85,.45)' },
        { at: ms, transform: `translateY(${b.y}px)` },
      ],
      delay,
    ),
  ]
}

const layer = { position: 'fixed', left: 0, top: 0, width: 0, height: 0, zIndex: 22, pointerEvents: 'none', overflow: 'visible' }
const abs = { position: 'absolute', left: 0, top: 0 }
const centred = (size) => ({ position: 'absolute', left: -size / 2, top: -size / 2, width: size, height: size })

// Taking it out. from: the button's ball; to: the pet's feet (centre bottom). onEnd: the ball is gone.
export function BallOut({ from, to, onEnd }) {
  const x = useRef(null)
  const y = useRef(null)
  const spin = useRef(null)
  const grow = useRef(null)
  const squash = useRef(null)
  const shadow = useRef(null)
  const flash = useRef(null)

  useEffect(() => {
    const land = { x: to.x, y: to.y - R }
    const FLIGHT = 620
    const anims = [
      // it leaves exactly on top of the button's ball, at its size, and swells to full size as it flies
      play(grow.current, [
        { at: 0, transform: `scale(${ON_BUTTON})`, easing: 'cubic-bezier(.3,.7,.4,1)' },
        { at: 260, transform: 'scale(1)' },
      ]),
      ...arc(x.current, y.current, from, land, FLIGHT, 90),
      // the vertical part goes on after the flight: a bounce and a little one
      play(
        y.current,
        [
          { at: 0, transform: `translateY(${land.y}px)`, easing: 'cubic-bezier(.2,.7,.4,1)' },
          { at: 150, transform: `translateY(${land.y - 24}px)`, easing: 'cubic-bezier(.6,0,.85,.45)' },
          { at: 290, transform: `translateY(${land.y}px)`, easing: 'cubic-bezier(.2,.7,.4,1)' },
          { at: 370, transform: `translateY(${land.y - 7}px)`, easing: 'cubic-bezier(.6,0,.85,.45)' },
          { at: 440, transform: `translateY(${land.y}px)` },
        ],
        FLIGHT,
        'forwards',
      ),
      // two turns in the air, then it sits still a moment, wobbles three times and opens
      play(spin.current, [
        { at: 0, transform: 'rotate(0deg)', easing: 'cubic-bezier(.25,.6,.4,1)' },
        { at: FLIGHT + 290, transform: 'rotate(720deg)' },
        { at: FLIGHT + 560, transform: 'rotate(720deg)', easing: 'ease-in-out' },
        { at: FLIGHT + 660, transform: 'rotate(696deg)', easing: 'ease-in-out' },
        { at: FLIGHT + 780, transform: 'rotate(738deg)', easing: 'ease-in-out' },
        { at: FLIGHT + 890, transform: 'rotate(710deg)', easing: 'ease-out' },
        { at: OPEN_MS, transform: 'rotate(720deg)' },
      ]),
      // squashes as it hits the ground, then bursts: swells and fades into the flash
      play(squash.current, [
        { at: 0, transform: 'scale(1,1)', opacity: 1 },
        { at: FLIGHT, transform: 'scale(1,1)', easing: 'ease-out' },
        { at: FLIGHT + 60, transform: 'scale(1.2,0.8)', easing: 'cubic-bezier(.34,1.56,.64,1)' },
        { at: FLIGHT + 200, transform: 'scale(1,1)' },
        { at: OPEN_MS - 120, transform: 'scale(1,1)', opacity: 1, easing: 'ease-in' },
        { at: OPEN_MS - 40, transform: 'scale(0.88,1.08)', opacity: 1, easing: 'ease-out' },
        { at: OPEN_MS + 140, transform: 'scale(1.5)', opacity: 0 },
      ]),
      // its shadow on the ground firms up as it comes down
      play(shadow.current, [
        { at: 0, transform: 'scale(0.3)', opacity: 0 },
        { at: FLIGHT, transform: 'scale(1)', opacity: 0.45 },
        { at: OPEN_MS, transform: 'scale(1)', opacity: 0.45, easing: 'ease-out' },
        { at: OPEN_MS + 200, transform: 'scale(1.4)', opacity: 0 },
      ]),
      play(
        flash.current,
        [
          { at: 0, transform: 'scale(0.2)', opacity: 0.95, easing: 'cubic-bezier(.2,.7,.3,1)' },
          { at: 460, transform: 'scale(2.6)', opacity: 0 },
        ],
        OPEN_MS - 30,
      ),
    ]
    const end = setTimeout(() => onEnd?.(), OPEN_MS + 520)
    return () => {
      clearTimeout(end)
      anims.forEach((a) => a?.cancel())
    }
    // one throw per mount
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div style={layer} aria-hidden="true">
      <div ref={shadow} style={{ ...abs, left: to.x - R, top: to.y - 4, width: R * 2, height: 8, borderRadius: '50%', background: 'rgba(0,0,0,0.55)', opacity: 0 }} />
      <div ref={flash} style={{ ...abs, left: to.x, top: to.y - R, opacity: 0 }}>
        <div style={{ ...centred(R * 6), borderRadius: '50%', background: 'radial-gradient(circle, #FFFFFF 0%, rgba(255,255,255,0.85) 35%, rgba(255,255,255,0) 70%)' }} />
      </div>
      <div ref={x} style={abs}>
        <div ref={y} style={abs}>
          <div ref={spin} style={centred(R * 2)}>
            <div ref={grow} style={{ width: '100%', height: '100%', transform: `scale(${ON_BUTTON})` }}>
              <div ref={squash} style={{ width: '100%', height: '100%', transformOrigin: '50% 100%' }}>
                <PokeBall size={R * 2} light />
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

// Calling it back. ball: the button's ball; pet: the pet's centre. onDone: all over, the pet can go.
export function BallRecall({ ball, pet, onDone }) {
  const holder = useRef(null)
  const beam = useRef(null)
  const x = useRef(null)
  const y = useRef(null)
  const orb = useRef(null)
  const ring = useRef(null)

  const dx = pet.x - ball.x
  const dy = pet.y - ball.y
  const length = Math.hypot(dx, dy)
  const angle = Math.atan2(dy, dx)

  useEffect(() => {
    const ORB_AT = BEAM_MS + 400 // the pet has shrunk to a point of light
    const anims = [
      // the button's own ball comes alive, exactly on top of it: tilts open towards the pet, snaps shut and
      // wobbles as it catches, then settles back into the button
      play(holder.current, [
        { at: 0, transform: 'scale(1) rotate(0deg)', opacity: 0, easing: 'ease-out' },
        { at: 80, transform: 'scale(1) rotate(0deg)', opacity: 1, easing: 'cubic-bezier(.34,1.56,.64,1)' },
        { at: 200, transform: 'scale(1.12) rotate(-18deg)', opacity: 1 },
        { at: CATCH_MS, transform: 'scale(1.12) rotate(-18deg)', opacity: 1, easing: 'ease-out' },
        { at: CATCH_MS + 70, transform: 'scale(0.9,1.14) rotate(0deg)', opacity: 1, easing: 'cubic-bezier(.34,1.56,.64,1)' },
        { at: CATCH_MS + 170, transform: 'scale(1.08) rotate(0deg)', opacity: 1, easing: 'ease-in-out' },
        { at: CATCH_MS + 260, transform: 'scale(1.08) rotate(-16deg)', opacity: 1, easing: 'ease-in-out' },
        { at: CATCH_MS + 350, transform: 'scale(1.08) rotate(12deg)', opacity: 1, easing: 'ease-in-out' },
        { at: CATCH_MS + 420, transform: 'scale(1) rotate(0deg)', opacity: 1, easing: 'ease-in' },
        { at: RECALL_MS, transform: 'scale(1) rotate(0deg)', opacity: 0 },
      ]),
      // the red beam shoots out to the pet, holds while it turns to light, and fades
      play(beam.current, [
        { at: 0, transform: `rotate(${angle}rad) scaleX(0)`, opacity: 1 },
        { at: 120, transform: `rotate(${angle}rad) scaleX(0)`, opacity: 1, easing: 'cubic-bezier(.2,.8,.3,1)' },
        { at: BEAM_MS, transform: `rotate(${angle}rad) scaleX(1)`, opacity: 1 },
        { at: ORB_AT, transform: `rotate(${angle}rad) scaleX(1)`, opacity: 1, easing: 'ease-in' },
        { at: ORB_AT + 160, transform: `rotate(${angle}rad) scaleX(1)`, opacity: 0 },
      ]),
      // the light flies back to the ball on a low arc
      ...arc(x.current, y.current, pet, ball, CATCH_MS - ORB_AT, 50, ORB_AT),
      play(
        orb.current,
        [
          { at: 0, transform: 'scale(0)', opacity: 0, easing: 'cubic-bezier(.34,1.56,.64,1)' },
          { at: 90, transform: 'scale(1.2)', opacity: 1 },
          { at: CATCH_MS - ORB_AT - 60, transform: 'scale(0.9)', opacity: 1, easing: 'ease-in' },
          { at: CATCH_MS - ORB_AT, transform: 'scale(0.3)', opacity: 0 },
        ],
        ORB_AT,
      ),
      // the catch: a red-and-white ring off the ball
      play(
        ring.current,
        [
          { at: 0, transform: 'scale(0.4)', opacity: 0.9, easing: 'cubic-bezier(.2,.7,.3,1)' },
          { at: 380, transform: 'scale(2.2)', opacity: 0 },
        ],
        CATCH_MS,
      ),
    ]
    const end = setTimeout(() => onDone?.(), RECALL_MS)
    return () => {
      clearTimeout(end)
      anims.forEach((a) => a?.cancel())
    }
    // one recall per mount
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  const glow = `0 0 10px ${pokeball.glow}, 0 0 22px ${pokeball.red}`
  return (
    <div style={layer} aria-hidden="true">
      <div ref={beam} style={{ ...abs, left: ball.x, top: ball.y - 2.5, width: length, height: 5, borderRadius: 3, transformOrigin: '0 50%', background: `linear-gradient(90deg, ${pokeball.white}, ${pokeball.glow} 30%, ${pokeball.red})`, boxShadow: glow, opacity: 0 }} />
      <div ref={x} style={abs}>
        <div ref={y} style={abs}>
          <div ref={orb} style={{ ...centred(18), borderRadius: '50%', background: `radial-gradient(circle, #FFFFFF 0%, ${pokeball.glow} 45%, ${pokeball.red} 100%)`, boxShadow: glow, opacity: 0 }} />
        </div>
      </div>
      <div style={{ ...abs, left: ball.x, top: ball.y }}>
        <div ref={ring} style={{ ...centred(R * 3), borderRadius: '50%', border: `3px solid ${pokeball.white}`, boxShadow: glow, opacity: 0 }} />
        <div ref={holder} style={{ ...centred(BUTTON_BALL_SIZE), opacity: 0 }}>
          <PokeBall size={BUTTON_BALL_SIZE} />
        </div>
      </div>
    </div>
  )
}
