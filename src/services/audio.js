import { Platform } from 'react-native'
import { createAudioPlayer, setAudioModeAsync } from 'expo-audio'
import { SFX, CRIES, ALARM, ALARM_TONE_SOURCES } from '../data/sounds'

// Kept soft on purpose: cries and tap sounds play a lot, so they sit well under full volume.
const VOLUME = { sfx: 0.35, tap: 0.28, cry: 0.25, music: 0.6 }
const players = {}
let enabled = true

// Mix with other audio (music apps) and keep playing when the ringer switch is off,
// since the sounds are part of the reward loop. The in-app toggle mutes everything.
export async function initAudio() {
  try {
    await setAudioModeAsync({ playsInSilentMode: true, interruptionMode: 'mixWithOthers' })
  } catch (error) {
    console.warn('PokeFocus: audio mode not set', error)
  }
  // Phones load every effect now, so the first tap answers at once. On the web each one is an audio element with its
  // own buffers, in every window, so there they load on first use (effect()).
  if (Platform.OS !== 'web') Object.keys(SFX).forEach(effect)
}

function effect(name) {
  if (SFX[name]) players[name] ??= makePlayer(SFX[name], name.startsWith('tap-') ? VOLUME.tap : VOLUME.sfx)
  return players[name]
}

function makePlayer(src, volume) {
  const p = createAudioPlayer(src)
  p.volume = volume
  return p
}

function replay(player) {
  if (!enabled || !player) return
  try {
    player.seekTo(0)
    player.play()
  } catch (error) {
    console.warn('PokeFocus: sound failed', error)
  }
}

export const setSoundEnabled = (on) => {
  enabled = on
  if (!on) stopMusic() // the in-app Sound toggle mutes everything, music included
}

// ---- music ----
// One long track at a time (separate from the short effects above). `onStop` fires exactly once,
// whether the song ends, the trainer stops it, or Sound is switched off, so the UI can follow.
let music = null

export function startMusic(src, onStop) {
  if (!enabled || !src) return false
  stopMusic()
  try {
    const player = createAudioPlayer(src)
    player.volume = VOLUME.music
    const subscription = player.addListener('playbackStatusUpdate', (status) => status.didJustFinish && stopMusic())
    music = { player, subscription, onStop }
    player.play()
    return true
  } catch (error) {
    console.warn('PokeFocus: music failed', error)
    stopMusic()
    return false
  }
}

export function stopMusic() {
  if (!music) return
  const { player, subscription, onStop } = music
  music = null
  try {
    subscription.remove()
    player.pause()
    player.remove()
  } catch {
    /* player already released */
  }
  onStop?.()
}

export const playSfx = (name) => enabled && replay(effect(name))

export function stopSfx(name) {
  try {
    players[name]?.pause()
  } catch {
    /* already stopped */
  }
}

// Cries load on first use and stay cached.
export function playCry(id) {
  if (!CRIES[id]) return
  players[`cry-${id}`] ??= makePlayer(CRIES[id], VOLUME.cry)
  replay(players[`cry-${id}`])
}

// ---- alarm ----
// Rings on a loop until stopped (services/alarm.js decides when). It has its own on/off setting, so it
// still rings when the general Sound toggle is off: an alarm that can be muted by accident isn't one.
let alarm = null

// volume 0..1; ramp: start quiet and rise to `volume` over ~10 s (a gentler wake-up); tone: an ALARM_TONES key
let rampTimer = null
export function startAlarmSound(volume = 1, ramp = false, tone = 'classic') {
  stopAlarmSound()
  try {
    alarm = createAudioPlayer(ALARM_TONE_SOURCES[tone] ?? ALARM)
    alarm.loop = true
    alarm.volume = ramp ? volume * 0.15 : volume
    alarm.play()
    if (ramp) {
      let step = 0
      rampTimer = setInterval(() => {
        step++
        if (alarm) alarm.volume = volume * Math.min(1, 0.15 + step * 0.085)
        if (step >= 10) clearInterval(rampTimer)
      }, 1000)
    }
  } catch (error) {
    console.warn('PokeFocus: alarm sound failed', error)
    alarm = null
  }
}

export function stopAlarmSound() {
  clearInterval(rampTimer)
  if (!alarm) return
  try {
    alarm.pause()
    alarm.remove()
  } catch {
    /* already released */
  }
  alarm = null
}
