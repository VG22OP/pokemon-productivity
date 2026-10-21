// ---- progression ----
export const XP_PER_LEVEL = 50
export const EVOLVE_LEVELS = [5, 12] // stage 1 and stage 2 unlock
export const MASTER_LEVEL = 16 // fully raised: unlocks a new partner

export const XP_TASK = 10
export const XP_FOCUS = 25
export const XP_QUEST = 50
export const STREAK_BONUS_CAP = 10 // +1 EXP per streak day on each session, up to +10

export const DAILY_GOAL = 4 // focus sessions per day (100 minutes)

export const levelFor = (xp) => Math.floor(xp / XP_PER_LEVEL) + 1
export const stageFor = (level) => (level >= EVOLVE_LEVELS[1] ? 2 : level >= EVOLVE_LEVELS[0] ? 1 : 0)

// ---- study ----
export const SUBJECTS = [
  { key: 'physics', label: 'Physics', short: 'Phy' },
  { key: 'chemistry', label: 'Chemistry', short: 'Chem' },
  { key: 'botany', label: 'Botany', short: 'Bot' },
  { key: 'zoology', label: 'Zoology', short: 'Zoo' },
]
export const subjectLabel = (key) => SUBJECTS.find((s) => s.key === key)?.label ?? ''

export const MODES = {
  focus: { label: 'Focus', minutes: 25, caption: '25 min focus' },
  short: { label: 'Break', minutes: 5, caption: '5 min break' },
  long: { label: 'Long break', minutes: 15, caption: '15 min break' },
}

export const MOVES = {
  fire: ['Ember', 'Flamethrower', 'Fire Blast'],
  water: ['Water Gun', 'Bubble Beam', 'Hydro Pump'],
  grass: ['Vine Whip', 'Razor Leaf', 'Solar Beam'],
}

// ---- starters ----
const line = (region, index, type, ids, names) => ({ key: `${region}-${index}`, region, index, type, ids, names })

export const REGIONS = [
  {
    key: 'kanto',
    name: 'Kanto',
    starters: [
      line('kanto', 0, 'grass', [1, 2, 3], ['Bulbasaur', 'Ivysaur', 'Venusaur']),
      line('kanto', 1, 'fire', [4, 5, 6], ['Charmander', 'Charmeleon', 'Charizard']),
      line('kanto', 2, 'water', [7, 8, 9], ['Squirtle', 'Wartortle', 'Blastoise']),
    ],
  },
  {
    key: 'johto',
    name: 'Johto',
    starters: [
      line('johto', 0, 'grass', [152, 153, 154], ['Chikorita', 'Bayleef', 'Meganium']),
      line('johto', 1, 'fire', [155, 156, 157], ['Cyndaquil', 'Quilava', 'Typhlosion']),
      line('johto', 2, 'water', [158, 159, 160], ['Totodile', 'Croconaw', 'Feraligatr']),
    ],
  },
  {
    key: 'hoenn',
    name: 'Hoenn',
    starters: [
      line('hoenn', 0, 'grass', [252, 253, 254], ['Treecko', 'Grovyle', 'Sceptile']),
      line('hoenn', 1, 'fire', [255, 256, 257], ['Torchic', 'Combusken', 'Blaziken']),
      line('hoenn', 2, 'water', [258, 259, 260], ['Mudkip', 'Marshtomp', 'Swampert']),
    ],
  },
]

export const getLine = (region, index) => REGIONS.find((r) => r.key === region)?.starters[index] ?? null
export const ALL_LINES = REGIONS.flatMap((r) => r.starters)
export const DEX_TOTAL = ALL_LINES.length * 3

// Every species in the app, with its line, for the Pokédex grid
export const DEX = ALL_LINES.flatMap((l) => l.ids.map((id, stage) => ({ id, stage, name: l.names[stage], line: l })))

// ---- gym badges (Kanto) ----
// `test` receives the persisted state and returns progress 0..1
export const BADGES = [
  { key: 'boulder', name: 'Boulder Badge', goal: 'Finish your first focus session', test: (s) => Math.min(1, s.stats.sessions / 1) },
  { key: 'cascade', name: 'Cascade Badge', goal: 'Finish 10 tasks', test: (s) => Math.min(1, s.stats.tasksDone / 10) },
  { key: 'thunder', name: 'Thunder Badge', goal: 'Study 3 days in a row', test: (s) => Math.min(1, s.streak.best / 3) },
  { key: 'rainbow', name: 'Rainbow Badge', goal: 'Finish 10 focus sessions', test: (s) => Math.min(1, s.stats.sessions / 10) },
  { key: 'soul', name: 'Soul Badge', goal: 'Complete 5 daily quests', test: (s) => Math.min(1, s.stats.quests / 5) },
  { key: 'marsh', name: 'Marsh Badge', goal: 'Study 7 days in a row', test: (s) => Math.min(1, s.streak.best / 7) },
  { key: 'volcano', name: 'Volcano Badge', goal: 'Finish 50 focus sessions', test: (s) => Math.min(1, s.stats.sessions / 50) },
  { key: 'earth', name: 'Earth Badge', goal: 'Fully raise a partner', test: (s) => Math.min(1, s.mastered.length / 1) },
]
