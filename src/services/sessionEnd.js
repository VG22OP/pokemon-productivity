import { clearEnding } from '../store/ui'
import { stopAlarm } from './alarm'
import { stopDailyGoalMusic } from './celebration'

// Closing the Session-End Stage. Kept here so the UI store stays free of service imports.
// silenceEnding: stop whatever is playing for it (the alarm, or the daily-goal song that replaces it) the
// moment the trainer taps, before the stage's short exit animation. dismissEnding: silence and close at once.
export function silenceEnding() {
  stopAlarm()
  stopDailyGoalMusic()
}

export function dismissEnding() {
  silenceEnding()
  clearEnding()
}
