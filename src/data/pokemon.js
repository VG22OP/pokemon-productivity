// ---- progression ----
export const XP_PER_LEVEL = 50
export const MASTER_LEVEL = 16 // fully raised: a new partner can join

export const XP_TASK = 10
export const XP_FOCUS = 25
export const XP_QUEST = 50
export const STREAK_BONUS_CAP = 10 // +1 EXP per streak day on each session, up to +10

export const DAILY_GOAL = 4 // focus sessions per day

export const levelFor = (xp) => Math.floor(xp / XP_PER_LEVEL) + 1
// Number of evolutions reached at this level for this line (0 = first form).
export const stageFor = (level, line) => line.evolve.filter((l) => level >= l).length

export const MODES = {
  focus: { label: 'Focus', minutes: 25, caption: '25 min focus' },
  short: { label: 'Break', minutes: 5, caption: '5 min break' },
  long: { label: 'Long break', minutes: 15, caption: '15 min break' },
}

// Moves by type, one per stage (two-stage lines use the first two).
export const MOVES = {
  fire: ['Ember', 'Flamethrower', 'Fire Blast'],
  water: ['Water Gun', 'Bubble Beam', 'Hydro Pump'],
  grass: ['Vine Whip', 'Razor Leaf', 'Solar Beam'],
  electric: ['Thunder Shock', 'Thunderbolt', 'Thunder'],
  rock: ['Rock Throw', 'Iron Tail', 'Stone Edge'],
  ghost: ['Lick', 'Shadow Punch', 'Shadow Ball'],
}

// ---- partners ----
// Three-stage lines evolve at Lv5 and Lv12; two-stage lines at Lv10.
const line = (group, index, type, ids, names) => ({
  key: `${group}-${index}`,
  region: group,
  index,
  type,
  ids,
  names,
  evolve: ids.length === 3 ? [5, 12] : [10],
})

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
  {
    key: 'kalos',
    name: 'Kalos',
    starters: [
      line('kalos', 0, 'grass', [650, 651, 652], ['Chespin', 'Quilladin', 'Chesnaught']),
      line('kalos', 1, 'fire', [653, 654, 655], ['Fennekin', 'Braixen', 'Delphox']),
      line('kalos', 2, 'water', [656, 657, 658], ['Froakie', 'Frogadier', 'Greninja']),
    ],
  },
  {
    key: 'special',
    name: 'Special',
    // locked until the trainer has fully raised one partner
    unlock: { hint: 'Fully raise a partner to unlock', test: (state) => state.mastered.length > 0 },
    starters: [
      line('special', 0, 'electric', [172, 25, 26], ['Pichu', 'Pikachu', 'Raichu']),
      line('special', 1, 'rock', [95, 208, 10072], ['Onix', 'Steelix', 'Mega Steelix']),
      line('special', 2, 'ghost', [92, 93, 94], ['Gastly', 'Haunter', 'Gengar']),
    ],
  },
]

export const isRegionLocked = (region, state) => !!region.unlock && !region.unlock.test(state)

export const getLine = (region, index) => REGIONS.find((r) => r.key === region)?.starters[index] ?? null
export const regionTotal = (region) => region.starters.reduce((n, l) => n + l.ids.length, 0)

// Every species by id: its line, stage within the line, name and type.
const SPECIES = Object.fromEntries(
  REGIONS.flatMap((r) => r.starters.flatMap((l) => l.ids.map((id, stage) => [id, { id, line: l, stage, name: l.names[stage], type: l.type }]))),
)
export const species = (id) => SPECIES[id] ?? null
export const DEX_TOTAL = REGIONS.reduce((n, r) => n + regionTotal(r), 0)
