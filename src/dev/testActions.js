// DEVELOPMENT / TESTING ONLY (see testMode.js). Controls for the Settings > Testing panel.
//
// Progress is added through the real pipeline (awardXp), so level-ups, evolutions, mastery, Mega
// Evolution, Pokédex registration and the reward overlays are the ones players get. Nothing here
// edits thresholds or the Mega rules. Every action does nothing outside __DEV__.
import AsyncStorage from '@react-native-async-storage/async-storage'
import { useGame, awardXp } from '../store/game'
import { toast, pushMoment, showEnding } from '../store/ui'
import { ringAlarm } from '../services/alarm'
import { playDailyGoalMusic } from '../services/celebration'
import { XP_PER_LEVEL, MEGA_LEVEL, getLine, levelFor } from '../data/pokemon'
import { megaStatus } from '../logic/rules'
import { SYNC_KEYS, adoptFromCloud } from '../logic/save'
import { TEST_BACKUP_KEY, useTestMode, isTestMode } from './testMode'

export const TEST_LEVELS = [5, 12, 16, MEGA_LEVEL]

const get = useGame.getState

// Copy the real synced fields aside, then switch test mode on. Nothing is switched on if the copy fails.
export async function enterTestMode() {
  if (!__DEV__ || isTestMode()) return
  const state = get()
  const snapshot = Object.fromEntries(SYNC_KEYS.map((k) => [k, state[k]]))
  try {
    await AsyncStorage.setItem(TEST_BACKUP_KEY, JSON.stringify(snapshot))
  } catch (error) {
    console.warn('PokeFocus: could not back up progress, test mode stays off', error)
    toast('Could not back up your progress. Test mode stays off.')
    return
  }
  useTestMode.setState({ active: true })
  toast('Test mode on. Your real progress is backed up.')
}

// Put the real progress back (through the same normaliser the cloud sync uses), then switch test mode off.
export async function exitTestMode() {
  if (!__DEV__ || !isTestMode()) return
  try {
    const raw = await AsyncStorage.getItem(TEST_BACKUP_KEY)
    if (!raw) throw new Error('backup missing')
    useGame.setState(adoptFromCloud(JSON.parse(raw)))
    await AsyncStorage.removeItem(TEST_BACKUP_KEY)
  } catch (error) {
    console.warn('PokeFocus: could not restore progress, test mode stays on', error)
    toast('Could not restore your progress. Test mode stays on.')
    return
  }
  useTestMode.setState({ active: false })
  toast('Test mode off. Your real progress is back.')
}

const partnerOrToast = () => {
  const { partner } = get()
  if (!partner) toast('Choose a partner first.')
  return partner
}

export function giveXp(amount) {
  if (!isTestMode() || !partnerOrToast()) return
  awardXp(amount, { text: `Test +${amount} EXP` })
}

// Raises only. Lowering would have to undo evolutions and mastery, which the real game never does;
// use "Reset test progression" to start the current partner over instead.
export function raiseToLevel(level) {
  const partner = isTestMode() && partnerOrToast()
  if (!partner) return
  const target = (level - 1) * XP_PER_LEVEL
  if (partner.xp >= target) return toast(`Already at Lv${levelFor(partner.xp)} or higher.`)
  awardXp(target - partner.xp, { text: `Test: raised to Lv${level}` })
}

// Start the current partner's line over, using the backed-up real progress as the base, so the
// rest of the trainer (other lines, roster, dex, streak) is exactly as it was when test mode began.
export async function resetTestProgression() {
  const partner = isTestMode() && partnerOrToast()
  if (!partner) return
  const line = getLine(partner.region, partner.index)
  let base
  try {
    base = adoptFromCloud(JSON.parse(await AsyncStorage.getItem(TEST_BACKUP_KEY)))
  } catch (error) {
    console.warn('PokeFocus: could not read the test-mode backup', error)
    toast('Could not read the backup. Nothing was reset.')
    return
  }
  const dex = { ...base.dex }
  line.ids.forEach((id) => delete dex[id])
  dex[line.ids[0]] = true
  const roster = { ...base.roster }
  // the partner at backup time is not in the backed-up roster: file it, or a reset on another line would drop its EXP
  if (base.partner) {
    const key = `${base.partner.region}-${base.partner.index}`
    roster[key] = Math.max(roster[key] ?? 0, base.partner.xp)
  }
  delete roster[line.key]
  useGame.setState({
    partner: { ...partner, xp: 0 },
    mastered: base.mastered.filter((k) => k !== line.key),
    roster,
    dex,
    companion: dex[get().companion] ? get().companion : null,
    tasks: [],
  })
  toast(`${line.names[0]} reset to Lv1 (test only).`)
}

// A plain-language report of where the current partner stands on Mega Evolution.
export function megaReport() {
  const { partner } = get()
  if (!partner) return 'No partner chosen.'
  const line = getLine(partner.region, partner.index)
  const m = megaStatus(partner)
  if (!m.capable) return `${line.names[0]} line has no Mega or Bond form.`
  if (m.active) return `${m.kind.short} active: ${m.name}. ${m.name} is ${get().dex[line.mega.id] ? '' : 'NOT '}registered in the Pokédex.`
  if (!m.atFinalForm) return `${m.name} needs the final form first (Lv${line.evolve.at(-1)}). Now Lv${m.level}.`
  return `Final form reached. ${m.name} comes automatically at Lv${m.requiredLevel}: ${m.expToGo} EXP to go (Lv${m.level} now).`
}

// ---- previews: the real moments, without changing any progress (they only touch what is on screen) ----

// The Session-End Stage after a focus session. ring: with the alarm (tap anywhere stops it); goal: the daily-goal
// act with the victory song instead of the alarm.
export function previewSessionEnd({ ring = true, goal = false } = {}) {
  if (!__DEV__) return
  const playing = goal && playDailyGoalMusic()
  if (ring && !playing) ringAlarm('focus', get().settings)
  showEnding({ mode: 'focus', minutes: 25, xp: 25, bonus: 3, questXp: goal ? 20 : 0, levelUp: null, goal: playing })
}

export function previewBreakEnd() {
  if (!__DEV__) return
  ringAlarm('short', get().settings)
  showEnding({ mode: 'short' })
}

export function previewLeagueUp() {
  if (__DEV__) pushMoment({ kind: 'league', from: 'silver', to: 'gold', minutes: 372 })
}

export function previewAchievement(id = 'focus-legend') {
  if (__DEV__) pushMoment({ kind: 'achievement', id })
}
