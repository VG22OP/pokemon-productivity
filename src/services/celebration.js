import { DAILY_GOAL_TRACK } from '../data/music'
import { startMusic, stopMusic } from './audio'
import { setMusicPlaying } from '../store/ui'

// The song that plays when the daily goal is completed. Silent until the track is added (data/music.js)
// and whenever Sound is off. The popup (components/DailyGoalPopup.js) calls stopDailyGoalMusic.
export function playDailyGoalMusic() {
  if (startMusic(DAILY_GOAL_TRACK, () => setMusicPlaying(false))) setMusicPlaying(true)
}

export const stopDailyGoalMusic = stopMusic
