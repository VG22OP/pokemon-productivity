// node scripts/gen-league-sfx.mjs
// Synthesizes the weekly-league promotion sounds into assets/sounds/ as 44.1 kHz 16-bit mono WAVs. They are
// original, generated from scratch (no samples, no dependencies), and the randomness is seeded, so every run
// writes the same bytes.
//
//   league-break.wav  ~0.9 s  The old league's shield shatters: a sharp crack (filtered noise, then two smaller
//                             cracks as the fracture runs), a spray of glassy shards (band-passed noise grains at
//                             3-6 kHz, densest at first, the bigger ones ringing on), a low thump falling 90 -> 45 Hz,
//                             and a few fragments landing and bouncing.
//   league-up.wav     ~1.8 s  The new league's shield rises, made to follow the break by ~170 ms: an impact boom
//                             (low sine and low-passed noise), a brass-like C major stab (band-limited saw/square
//                             partials through an opening low-pass, 15 ms attack, slight vibrato), a rising bell
//                             arpeggio (G6 C7 E7 G7) and a soft shimmer tail.
//
// Every decay is an exponential ramp to 0.001 or above (sound dies away exponentially; linear decays sound cut
// off), both ends get a short fade against clicks, DC is removed, and each file peaks at -3 dBFS. The app plays
// effects at 0.35 volume (services/audio.js), so the balance between the layers matters more than the level here.
import { writeFileSync } from 'node:fs'

const SR = 44100
const TAU = 2 * Math.PI
const PEAK_DBFS = -3
const OUT_DIR = new URL('../assets/sounds/', import.meta.url)

// ---- building blocks ----

// Seeded PRNG (mulberry32), uniform in [0, 1).
function seeded(seed) {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = Math.imul(a ^ (a >>> 15), a | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const white = (rnd) => rnd() * 2 - 1
const cents = (c) => 2 ** (c / 1200)
const smoothstep = (from, to, t) => {
  const x = Math.min(Math.max((t - from) / (to - from), 0), 1)
  return x * x * (3 - 2 * x)
}

// 'C4' -> 261.63 Hz (equal temperament, A4 = 440 Hz)
function note(name) {
  const [, letter, sharp, octave] = /^([A-G])(#?)(\d)$/.exec(name)
  const semitone = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }[letter] + (sharp ? 1 : 0)
  return 440 * 2 ** ((semitone + 12 * (Number(octave) + 1) - 69) / 12)
}

// Web Audio-style gain automation from 0 through [time, value, 'lin' | 'exp'] points. 'lin' is for attacks only;
// decays are 'exp' and never aim below 0.001 (an exponential ramp can't reach 0). Past the last point the voice has
// stopped, as after osc.stop().
function envelope(...points) {
  let previous = 0
  for (const [, value, curve] of points) {
    if (curve === 'exp' && Math.min(previous, value) < 0.001) throw new Error('exponential ramps must stay >= 0.001')
    previous = value
  }
  const gain = (t) => {
    let t0 = 0
    let v0 = 0
    for (const [t1, v1, curve] of points) {
      if (t < t1) {
        const x = (t - t0) / (t1 - t0)
        return curve === 'exp' ? v0 * (v1 / v0) ** x : v0 + (v1 - v0) * x
      }
      t0 = t1
      v0 = v1
    }
    return 0
  }
  gain.end = points.at(-1)[0]
  return gain
}

// Exponential glide from `start` through [time, value] points, holding the last value (pitch drops, filter sweeps).
function path(start, ...points) {
  return (t) => {
    let t0 = 0
    let v0 = start
    for (const [t1, v1] of points) {
      if (t < t1) return v0 * (v1 / v0) ** ((t - t0) / (t1 - t0))
      t0 = t1
      v0 = v1
    }
    return v0
  }
}

// RBJ-cookbook biquad. 'bandpass' has a 0 dB peak, so Q changes the color, not the level at the center.
const BIQUAD_NUMERATORS = {
  lowpass: (cos) => [(1 - cos) / 2, 1 - cos, (1 - cos) / 2],
  highpass: (cos) => [(1 + cos) / 2, -(1 + cos), (1 + cos) / 2],
  bandpass: (cos, alpha) => [alpha, 0, -alpha],
}
class Biquad {
  constructor(type, freq, q) {
    this.x1 = this.x2 = this.y1 = this.y2 = 0
    this.set(type, freq, q)
  }

  set(type, freq, q) {
    if (!BIQUAD_NUMERATORS[type]) throw new Error(`unknown filter type: ${type}`)
    const w = (TAU * freq) / SR
    const cos = Math.cos(w)
    const alpha = Math.sin(w) / (2 * q)
    const a0 = 1 + alpha
    const [b0, b1, b2] = BIQUAD_NUMERATORS[type](cos, alpha)
    this.b0 = b0 / a0
    this.b1 = b1 / a0
    this.b2 = b2 / a0
    this.a1 = (-2 * cos) / a0
    this.a2 = (1 - alpha) / a0
  }

  process(x) {
    const y = this.b0 * x + this.b1 * this.x1 + this.b2 * this.x2 - this.a1 * this.y1 - this.a2 * this.y2
    this.x2 = this.x1
    this.x1 = x
    this.y2 = this.y1
    this.y1 = y
    return y
  }
}

// Band-limited saw and square, summed from their harmonics (phase in cycles), so nothing aliases, even under vibrato.
const HARMONICS_BELOW_HZ = 9000
function saw(phase, freq) {
  let sum = 0
  for (let k = 1; k * freq < HARMONICS_BELOW_HZ; k++) sum += Math.sin(TAU * k * phase) / k
  return sum * (2 / Math.PI)
}
function square(phase, freq) {
  let sum = 0
  for (let k = 1; k * freq < HARMONICS_BELOW_HZ; k += 2) sum += Math.sin(TAU * k * phase) / k
  return sum * (4 / Math.PI)
}

// Adds a voice into `out` from `at` seconds; `sample(t, i)` gives its value t seconds (i samples) after it starts.
function add(out, at, duration, sample) {
  const start = Math.round(at * SR)
  const count = Math.min(Math.ceil(duration * SR), out.length - start)
  for (let i = 0; i < count; i++) out[start + i] += sample(i / SR, i)
}

// Runs a whole stem through a filter whose cutoff follows `cutoff(t)`.
function sweepFilter(stem, type, cutoff, q) {
  const filter = new Biquad(type, cutoff(0), q)
  for (let i = 0; i < stem.length; i++) {
    if (i % 32 === 0) filter.set(type, cutoff(i / SR), q)
    stem[i] = filter.process(stem[i])
  }
}

// Sums [stem, gain] pairs: the balance of a whole sound, in one place.
function mix(length, ...stems) {
  const out = new Float64Array(length)
  for (const [stem, gain] of stems) for (let i = 0; i < length; i++) out[i] += gain * stem[i]
  return out
}

// ---- voices ----

// A burst of filtered noise: the shield giving way.
function crack(out, at, rnd, { gain, decay, lowCut }) {
  const env = envelope([0.0004, 1, 'lin'], [decay, 0.001, 'exp'])
  const hp = new Biquad('highpass', lowCut, 0.707)
  const lp = new Biquad('lowpass', 8000, 0.707)
  add(out, at, env.end, (t) => gain * env(t) * lp.process(hp.process(white(rnd))))
}

// One shard: a grain of noise focused by two band-pass stages, scaled to unit RMS so its frequency and Q set the
// color rather than the level. `ring` adds two inharmonic sine partials that outlast the grain: what reads as glass.
function shard(out, at, rnd, { freq, q, decay, gain, ring = 0 }) {
  const env = envelope([0.0006, 1, 'lin'], [decay, 0.001, 'exp'])
  const bp1 = new Biquad('bandpass', freq, q)
  const bp2 = new Biquad('bandpass', freq, q)
  // two cascaded resonators pass about (pi / 4) * freq / q of the white noise's band (variance 1/3)
  const unitRms = 1 / Math.sqrt(((Math.PI / 4) * (freq / q)) / (SR / 2) / 3)
  add(out, at, env.end, (t) => gain * unitRms * env(t) * bp2.process(bp1.process(white(rnd))))
  if (!ring) return
  for (const [ratio, level, life] of [[1, 1, 2.2], [1.47, 0.4, 1.3]]) {
    const ringEnv = envelope([0.001, 1, 'lin'], [decay * life, 0.001, 'exp'])
    let phase = 0
    add(out, at, ringEnv.end, (t) => {
      phase = (phase + (freq * ratio) / SR) % 1
      return gain * ring * level * ringEnv(t) * Math.sin(TAU * phase)
    })
  }
}

// A sine whose pitch drops, saturated a little so its overtones still carry on phone speakers that can't play the
// fundamental. The saturation follows the envelope, so the overtones fade faster than the body.
function thump(out, at, { from, to, glide, decay, gain, drive = 1.6 }) {
  const env = envelope([0.003, 1, 'lin'], [decay, 0.001, 'exp'])
  const pitch = path(from, [glide, to])
  let phase = 0
  add(out, at, env.end, (t) => {
    phase = (phase + pitch(t) / SR) % 1
    return (gain * Math.tanh(drive * env(t) * Math.sin(TAU * phase))) / Math.tanh(drive)
  })
}

// Low-passed noise with a falling cutoff: the body of an impact.
function rumble(out, at, rnd, { from, to, sweep, decay, gain }) {
  const env = envelope([0.003, 1, 'lin'], [decay, 0.001, 'exp'])
  const cutoff = path(from, [sweep, to])
  const lp = new Biquad('lowpass', from, 0.9)
  add(out, at, env.end, (t, i) => {
    if (i % 32 === 0) lp.set('lowpass', cutoff(t), 0.9)
    return gain * env(t) * lp.process(white(rnd))
  })
}

// One brass player: a saw, with a square a few cents sharp for the reedy edge. It scoops up into pitch the way a
// player does, and its vibrato only arrives once the note is held.
const SQUARE_DETUNE = cents(6)
function brassVoice(out, at, pick, { freq, gain }) {
  const env = envelope([0.015, 1, 'lin'], [0.16, 0.55, 'exp'], [1.25, 0.001, 'exp'])
  const scoop = 18 + 12 * pick() // cents flat at the onset
  const scoopTime = 0.01 + 0.006 * pick()
  const rate = 5.2 + 0.8 * pick() // vibrato Hz, a little different per player
  const offset = TAU * pick()
  let sawPhase = 0
  let squarePhase = 0
  add(out, at, env.end, (t) => {
    const vibrato = 9 * smoothstep(0.12, 0.4, t) * Math.sin(TAU * rate * t + offset)
    const f = freq * cents(vibrato - scoop * Math.exp(-t / scoopTime))
    sawPhase = (sawPhase + f / SR) % 1
    squarePhase = (squarePhase + (f * SQUARE_DETUNE) / SR) % 1
    return gain * env(t) * (saw(sawPhase, f) + 0.35 * square(squarePhase, f))
  })
}

// A struck bell: a sine, a partner 2.6 cents sharp so the note shimmers as the two beat, and the inharmonic
// overtones of a struck bar (2.76x, 5.40x), which die away faster. Overtones above 12 kHz are left out.
const BELL_PARTIALS = [
  // ratio, level, decay relative to the fundamental's
  [1, 1, 1],
  [cents(2.6), 0.35, 1],
  [2.756, 0.22, 0.4],
  [5.404, 0.07, 0.22],
]
function bell(out, at, { freq, gain, decay, attack = 0.0012 }) {
  for (const [ratio, level, life] of BELL_PARTIALS) {
    if (freq * ratio > 12000) continue
    const env = envelope([attack, 1, 'lin'], [decay * life, 0.001, 'exp'])
    let phase = 0
    add(out, at, env.end, (t) => {
      phase = (phase + (freq * ratio) / SR) % 1
      return gain * level * env(t) * Math.sin(TAU * phase)
    })
  }
}

// High, glittering air under the tail: noise kept between 5.5 and 11 kHz, swelling in and fading out, fluttering.
function air(out, at, rnd, { gain, swell, decay }) {
  const env = envelope([swell, 1, 'lin'], [decay, 0.001, 'exp'])
  const hp = new Biquad('highpass', 5500, 0.707)
  const lp = new Biquad('lowpass', 11000, 0.707)
  add(out, at, env.end, (t) => {
    const flutter = 0.75 + 0.25 * Math.sin(TAU * 6.5 * t)
    return gain * env(t) * flutter * lp.process(hp.process(white(rnd)))
  })
}

// ---- the two sounds ----
// `pick` draws the choices (when, how high, how long) and `hiss` the noise samples, apart, so retuning one voice
// leaves every other voice's choices as they were.

function leagueBreak() {
  const length = Math.round(0.9 * SR)
  const pick = seeded(0xb4ea7)
  const hiss = seeded(0x5ad5)
  const cracks = new Float64Array(length)
  const shards = new Float64Array(length)
  const weight = new Float64Array(length)

  // the crack, then two smaller ones as the fracture runs across the shield
  crack(cracks, 0, hiss, { gain: 1, decay: 0.014, lowCut: 700 })
  crack(cracks, 0.014, hiss, { gain: 0.5, decay: 0.007, lowCut: 1500 })
  crack(cracks, 0.031, hiss, { gain: 0.32, decay: 0.005, lowCut: 1500 })

  // the spray: shards over ~300 ms, densest at first, the later ones smaller and shorter; about a third ring on
  for (let k = 0; k < 30; k++) {
    const p = pick() ** 1.8
    shard(shards, 0.003 + 0.3 * p, hiss, {
      freq: 3000 * 2 ** pick(),
      q: 2 + 3 * pick(),
      decay: (0.03 + 0.055 * pick()) * (1 - 0.35 * p),
      gain: (0.45 + 0.55 * pick()) * (1 - 0.7 * p),
      ring: pick() < 0.35 ? 0.65 : 0,
    })
  }
  // a few fragments landing, each bouncing sooner and softer than the bounce before (the same piece, the same pitch)
  for (let k = 0; k < 4; k++) {
    const freq = 3200 * 2 ** (0.8 * pick())
    let at = 0.34 + 0.11 * k + 0.03 * pick()
    let gap = 0.06 + 0.03 * pick()
    let gain = 0.32 * Math.exp(-(at - 0.34) / 0.25) * (0.7 + 0.3 * pick())
    for (let bounce = 0; bounce < 3 && at < 0.85; bounce++) {
      shard(shards, at, hiss, { freq, q: 4.5, decay: 0.03 - 0.007 * bounce, gain, ring: bounce === 0 ? 0.5 : 0 })
      at += gap
      gap *= 0.6
      gain *= 0.5
    }
  }

  thump(weight, 0, { from: 90, to: 45, glide: 0.16, decay: 0.26, gain: 1 })
  rumble(weight, 0, hiss, { from: 900, to: 200, sweep: 0.05, decay: 0.08, gain: 1.2 })

  return mix(length, [cracks, 1.5], [shards, 0.25], [weight, 0.6])
}

function leagueUp() {
  const length = Math.round(1.8 * SR)
  const pick = seeded(0x1ea9e0)
  const hiss = seeded(0x5b1e)
  const boom = new Float64Array(length)
  const brass = new Float64Array(length)
  const bells = new Float64Array(length)
  const shimmer = new Float64Array(length)

  thump(boom, 0, { from: 78, to: 40, glide: 0.35, decay: 0.75, gain: 1, drive: 1.4 })
  rumble(boom, 0, hiss, { from: 1400, to: 160, sweep: 0.3, decay: 0.55, gain: 2.5 })

  // the stab: C major, the low voices a few ms ahead as a section plays, then a low-pass that opens with the attack
  // (the brassy "bwah") and closes as it fades
  const chord = [['C3', 0.7], ['G3', 0.65], ['C4', 0.75], ['E4', 0.7], ['G4', 0.65], ['C5', 0.5]]
  chord.forEach(([name, gain], i) => brassVoice(brass, 0.0025 * i, pick, { freq: note(name), gain }))
  sweepFilter(brass, 'lowpass', path(450, [0.03, 3600], [0.3, 1500], [1.1, 700]), 1.2)

  // the arpeggio rises a little faster each step and swells to the top note, which rings on into the tail
  const arpeggio = [['G6', 0.11, 0.85], ['C7', 0.19, 0.9], ['E7', 0.26, 0.95], ['G7', 0.32, 1.35]]
  arpeggio.forEach(([name, at, decay], i) => bell(bells, at, { freq: note(name), gain: 0.8 + 0.1 * i, decay }))

  // the tail: sparkles on the chord's upper notes, thinning out, over a breath of high air
  const sparkleNotes = ['C7', 'E7', 'G7', 'C8', 'E8']
  for (let k = 0; k < 14; k++) {
    const at = 0.38 + 0.95 * (k / 13) ** 1.3 + 0.02 * pick()
    bell(shimmer, at, {
      freq: note(sparkleNotes[Math.floor(pick() * sparkleNotes.length)]),
      gain: Math.exp(-(at - 0.38) / 0.55) * (0.6 + 0.4 * pick()),
      decay: 0.18 + 0.22 * pick(),
      attack: 0.003,
    })
  }
  air(shimmer, 0.28, hiss, { gain: 0.25, swell: 0.25, decay: 1.47 })

  return mix(length, [boom, 0.5], [brass, 0.3], [bells, 0.14], [shimmer, 0.08])
}

// ---- output ----

// DC blocked, faded in and out (raised cosine), normalized to the peak target, as 16-bit samples.
function master(signal, { fadeIn, fadeOut }) {
  let x1 = 0
  let y1 = 0
  for (let i = 0; i < signal.length; i++) {
    const y = signal[i] - x1 + 0.9995 * y1 // one-pole high-pass at ~3.5 Hz
    x1 = signal[i]
    y1 = y
    signal[i] = y
  }
  const mean = signal.reduce((sum, v) => sum + v, 0) / signal.length
  for (let i = 0; i < signal.length; i++) signal[i] -= mean

  const fade = (count, i) => 0.5 - 0.5 * Math.cos((Math.PI * i) / count)
  const fadeInCount = Math.round(fadeIn * SR)
  const fadeOutCount = Math.round(fadeOut * SR)
  for (let i = 0; i < fadeInCount; i++) signal[i] *= fade(fadeInCount, i)
  for (let i = 0; i < fadeOutCount; i++) signal[signal.length - 1 - i] *= fade(fadeOutCount, i)

  const peak = signal.reduce((max, v) => Math.max(max, Math.abs(v)), 0)
  const scale = (10 ** (PEAK_DBFS / 20) / peak) * 32767
  return Int16Array.from(signal, (v) => Math.round(v * scale))
}

function wav(pcm) {
  const bytes = Buffer.alloc(44 + pcm.length * 2)
  bytes.write('RIFF', 0, 'ascii')
  bytes.writeUInt32LE(36 + pcm.length * 2, 4)
  bytes.write('WAVEfmt ', 8, 'ascii')
  bytes.writeUInt32LE(16, 16) // fmt chunk size
  bytes.writeUInt16LE(1, 20) // PCM
  bytes.writeUInt16LE(1, 22) // mono
  bytes.writeUInt32LE(SR, 24)
  bytes.writeUInt32LE(SR * 2, 28) // byte rate
  bytes.writeUInt16LE(2, 32) // block align
  bytes.writeUInt16LE(16, 34) // bits per sample
  bytes.write('data', 36, 'ascii')
  bytes.writeUInt32LE(pcm.length * 2, 40)
  pcm.forEach((v, i) => bytes.writeInt16LE(v, 44 + i * 2))
  return bytes
}

const SOUNDS = [
  ['league-break.wav', leagueBreak, { fadeIn: 0.002, fadeOut: 0.04 }],
  ['league-up.wav', leagueUp, { fadeIn: 0.002, fadeOut: 0.08 }],
]
for (const [file, render, fades] of SOUNDS) {
  const pcm = master(render(), fades)
  writeFileSync(new URL(file, OUT_DIR), wav(pcm))
  const peakDb = 20 * Math.log10(pcm.reduce((max, v) => Math.max(max, Math.abs(v)), 0) / 32768)
  console.log(`${file.padEnd(17)} ${(pcm.length / SR).toFixed(2)} s  peak ${peakDb.toFixed(1)} dBFS`)
}
