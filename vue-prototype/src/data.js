const sprites = import.meta.glob('./assets/pokemon/*.gif', {
  eager: true,
  query: '?url',
  import: 'default',
})

export const spriteUrl = (id) => sprites[`./assets/pokemon/${id}.gif`]

// Level at which each evolution happens (stage 1 and stage 2)
export const EVOLVE_LEVELS = [3, 6]
export const XP_PER_LEVEL = 50
export const XP_TASK = 10
export const XP_FOCUS = 25

export const MOVES = {
  fire: ['Ember', 'Flamethrower', 'Fire Blast'],
  water: ['Water Gun', 'Bubble Beam', 'Hydro Pump'],
  grass: ['Vine Whip', 'Razor Leaf', 'Solar Beam'],
}

export const MODES = {
  focus: { label: 'Focus', minutes: 25 },
  short: { label: 'Short break', minutes: 5 },
  long: { label: 'Long break', minutes: 15 },
  demo: { label: 'Demo 1m', minutes: 1 },
}

// [grass, fire, water] starters per region: each is [id, id, id] + names
const line = (type, ids, names) => ({ type, ids, names })

export const REGIONS = [
  {
    key: 'kanto',
    name: 'Kanto',
    starters: [
      line('grass', [1, 2, 3], ['Bulbasaur', 'Ivysaur', 'Venusaur']),
      line('fire', [4, 5, 6], ['Charmander', 'Charmeleon', 'Charizard']),
      line('water', [7, 8, 9], ['Squirtle', 'Wartortle', 'Blastoise']),
    ],
  },
  {
    key: 'johto',
    name: 'Johto',
    starters: [
      line('grass', [152, 153, 154], ['Chikorita', 'Bayleef', 'Meganium']),
      line('fire', [155, 156, 157], ['Cyndaquil', 'Quilava', 'Typhlosion']),
      line('water', [158, 159, 160], ['Totodile', 'Croconaw', 'Feraligatr']),
    ],
  },
  {
    key: 'hoenn',
    name: 'Hoenn',
    starters: [
      line('grass', [252, 253, 254], ['Treecko', 'Grovyle', 'Sceptile']),
      line('fire', [255, 256, 257], ['Torchic', 'Combusken', 'Blaziken']),
      line('water', [258, 259, 260], ['Mudkip', 'Marshtomp', 'Swampert']),
    ],
  },
]

export const getLine = (region, index) =>
  REGIONS.find((r) => r.key === region)?.starters[index] ?? null

export const levelFor = (xp) => Math.floor(xp / XP_PER_LEVEL) + 1
export const stageFor = (level) =>
  level >= EVOLVE_LEVELS[1] ? 2 : level >= EVOLVE_LEVELS[0] ? 1 : 0
