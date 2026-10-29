// The alarm's own settings and their limits. Pure, so tests can check them; store/game.js keeps them in
// `settings`, services/alarm.js and services/notifications.js read them.
export const ALARM_VOLUMES = [0.25, 0.5, 0.75, 1] // in-app ring loudness (the phone's alarm volume governs background alerts)
export const ALARM_RING_SECONDS = [15, 30, 60, 120] // how long it rings before stopping by itself
// What it rings with: the original alarm, or one of three Pokémon tracks (assets/sounds/tone_<key>_<s>.mp3).
export const ALARM_TONES = [
  { key: 'classic', label: 'Classic' },
  { key: 'gym', label: 'Gym' },
  { key: 'route', label: 'Route 1' },
  { key: 'greninja', label: 'Greninja' },
]
export const ALARM_DEFAULTS = { alarm: true, alarmVolume: 1, alarmVibrate: true, alarmRingSec: 60, alarmRamp: false, alarmTone: 'classic' }

const nearest = (list, v, fallback) => (Number.isFinite(Number(v)) ? list.reduce((best, x) => (Math.abs(x - v) < Math.abs(best - v) ? x : best), list[0]) : fallback)

// Older saves get the defaults; anything out of range snaps to the nearest allowed value.
export function normalizeAlarm(s) {
  return {
    alarm: s.alarm !== false,
    alarmVolume: nearest(ALARM_VOLUMES, s.alarmVolume, ALARM_DEFAULTS.alarmVolume),
    alarmVibrate: s.alarmVibrate !== false,
    alarmRingSec: nearest(ALARM_RING_SECONDS, s.alarmRingSec, ALARM_DEFAULTS.alarmRingSec),
    alarmRamp: !!s.alarmRamp,
    alarmTone: ALARM_TONES.some((t) => t.key === s.alarmTone) ? s.alarmTone : ALARM_DEFAULTS.alarmTone,
  }
}

// With the screen off only the notification can ring, and Android plays its sound once, start to end. So the
// background alarm uses a sound file as long as the ring (assets/sounds/alarm_<s>.wav), at most a minute:
// 2 min would mean a 2.6 MB sound for an edge case, so "2 min" rings for one minute in the background.
export const BACKGROUND_RING_SECONDS = [15, 30, 60]
export const backgroundRing = (sec) => BACKGROUND_RING_SECONDS.reduce((best, s) => (s <= (Number(sec) || 60) ? s : best), BACKGROUND_RING_SECONDS[0])

// The background sound file for a tone and ring length, as bundled in the Android app (app.json).
export const toneFile = (tone, sec) => (tone && tone !== 'classic' ? `tone_${tone}_${sec}.mp3` : `alarm_${sec}.wav`)

export const formatRing = (sec) => (sec < 60 ? `${sec} s` : `${sec / 60} min`)
