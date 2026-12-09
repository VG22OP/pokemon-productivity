import { DAILY_GOAL_TRACK } from '../data/music'
import { startMusic, stopMusic } from './audio'
import { setMusicPlaying } from '../store/ui'

// The song that plays when the daily goal is completed, in place of the alarm. Silent when no track is
// added (data/music.js) and whenever Sound is off; returns whether it is playing, so the caller can fall
// back to the alarm. The Session-End Stage stops it (services/sessionEnd.js).
export function playDailyGoalMusic() {
  const playing = startMusic(DAILY_GOAL_TRACK, () => setMusicPlaying(false))
  if (playing) setMusicPlaying(true)
  return playing
}

export const stopDailyGoalMusic = stopMusic
