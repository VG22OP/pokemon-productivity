// ---- progression ----
export const XP_PER_LEVEL = 50
export const MASTER_LEVEL = 16 // fully raised: the partner is "mastered"
export const MEGA_LEVEL = 32 // a fully evolved Pokémon with a canonical Mega form can Mega Evolve

export const XP_TASK = 10
export const XP_QUEST = 50 // what the daily goal pays at the default (4 sessions of 25 min); see questXp
// Daily goal reward: half an EXP per minute focused that day, so it grows with real work and a goal met with
// a couple of 1-minute sessions is worth next to nothing. 4 × 25 min = 100 min → 50 EXP.
export const QUEST_XP_PER_MINUTE = 0.5
export const questXp = (minutesToday) => Math.max(1, Math.round((Number(minutesToday) || 0) * QUEST_XP_PER_MINUTE))
export const STREAK_BONUS_CAP = 10 // +1 EXP per streak day on a full-length session, up to +10
export const STREAK_BONUS_MIN_MINUTES = 25 // shorter sessions earn plain minutes only, so 1-minute sessions can't farm the bonus

// ---- user-adjustable limits ----
export const FOCUS_MIN = 1
export const FOCUS_MAX = 60
export const FOCUS_DEFAULT = 25
export const DAILY_GOAL = 4 // default focus sessions per day
export const GOAL_MIN = 1
export const GOAL_MAX = 12
export const MAX_ACTIVE_TASKS = 5

const clampInt = (n, lo, hi, fallback) => (Number.isFinite(Number(n)) ? Math.min(hi, Math.max(lo, Math.round(Number(n)))) : fallback)
export const clampFocusMinutes = (n) => clampInt(n, FOCUS_MIN, FOCUS_MAX, FOCUS_DEFAULT)
// Per-mode length limits (minutes) and defaults. Focus keeps FOCUS_*; breaks are adjustable too.
export const MODE_LIMITS = {
  focus: { min: FOCUS_MIN, max: FOCUS_MAX, def: FOCUS_DEFAULT, key: 'focusMinutes', label: 'FOCUS' },
  short: { min: 1, max: 30, def: 5, key: 'breakMinutes', label: 'BREAK' },
  long: { min: 1, max: 60, def: 15, key: 'longBreakMinutes', label: 'LONG BREAK' },
}
export const clampModeMinutes = (mode, n) => clampInt(n, MODE_LIMITS[mode].min, MODE_LIMITS[mode].max, MODE_LIMITS[mode].def)
// How many focus sessions before the long break comes round (auto break), 2 to 8.
export const LONG_BREAK_EVERY = { min: 2, max: 8, def: 4 }
export const clampLongBreakEvery = (n) => clampInt(n, LONG_BREAK_EVERY.min, LONG_BREAK_EVERY.max, LONG_BREAK_EVERY.def)
export const clampDailyGoal =(n) => clampInt(n, GOAL_MIN, GOAL_MAX, DAILY_GOAL)

// One EXP per completed focus minute. Full-length sessions keep the streak bonus.
export const focusXp = (minutes) => Math.round(minutes)
export const streakBonus = (minutes, streak) =>
  minutes >= STREAK_BONUS_MIN_MINUTES && streak >= 2 ? Math.min(streak, STREAK_BONUS_CAP) : 0

export const levelFor = (xp) => Math.floor(xp / XP_PER_LEVEL) + 1

export const MODES = {
  focus: { label: 'Focus', minutes: FOCUS_DEFAULT, caption: 'min focus' },
  short: { label: 'Break', minutes: 5, caption: '5 min break' },
  long: { label: 'Long break', minutes: 15, caption: '15 min break' },
}

// ---- partners ----
// A line is its normal evolution stages plus, for species with a canonical Mega form, a separate
// `mega`. Three-stage lines evolve at Lv5 and Lv12, two-stage lines at Lv10; Mega Evolution is
// never a normal stage: it needs the final stage and MEGA_LEVEL.
//   stages / stageNames: the normal evolutions · ids / names: every form a trainer can see, Mega last
// `mega` is the line's special final form, whatever its kind (FORM_KINDS): a Mega Evolution, or Greninja's Bond
// Evolution into Ash-Greninja. Both are reached the same way (final form + MEGA_LEVEL); only the wording differs.
const line = (group, index, type, stages, stageNames, mega = null) => ({
  key: `${group}-${index}`,
  region: group,
  index,
  type,
  stages,
  stageNames,
  // three-stage lines evolve at Lv5 and Lv12, two-stage at Lv10; a one-stage line (a lone
  // evolved form such as Gallade) has no normal evolutions - it starts final and only Mega Evolves
  evolve: stages.length === 3 ? [5, 12] : stages.length === 2 ? [10] : [],
  mega: mega && { kind: 'mega', ...mega, level: MEGA_LEVEL },
  ids: mega ? [...stages, mega.id] : stages,
  names: mega ? [...stageNames, mega.name] : stageNames,
})

// Evolution stage index (into `ids`) at this level: normal evolutions first, then the Mega form.
export const stageFor = (level, line) => {
  const normal = line.evolve.filter((l) => level >= l).length
  return line.mega && normal === line.stages.length - 1 && level >= line.mega.level ? line.stages.length : normal
}
export const isFinalNormal = (level, line) => line.evolve.filter((l) => level >= l).length === line.stages.length - 1
export const isMegaForm = (line, stage) => !!line.mega && stage >= line.stages.length

// How each kind of special final form is named in the app.
export const FORM_KINDS = {
  mega: { short: 'Mega', noun: 'Mega Evolution', verb: 'Mega Evolves', past: 'Mega Evolved' },
  bond: { short: 'Bond', noun: 'Bond Evolution', verb: 'Bond Evolves', past: 'Bond Evolved' },
}
// The naming for a line's special form, or null when it has none.
export const formKind = (line) => (line?.mega ? FORM_KINDS[line.mega.kind] : null)

export const REGIONS = [
  {
    key: 'kanto',
    name: 'Kanto',
    starters: [
      line('kanto', 0, 'grass', [1, 2, 3], ['Bulbasaur', 'Ivysaur', 'Venusaur'], { id: 10033, name: 'Mega Venusaur' }),
      line('kanto', 1, 'fire', [4, 5, 6], ['Charmander', 'Charmeleon', 'Charizard'], { id: 10034, name: 'Mega Charizard X' }),
      line('kanto', 2, 'water', [7, 8, 9], ['Squirtle', 'Wartortle', 'Blastoise'], { id: 10036, name: 'Mega Blastoise' }),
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
      line('hoenn', 0, 'grass', [252, 253, 254], ['Treecko', 'Grovyle', 'Sceptile'], { id: 10065, name: 'Mega Sceptile' }),
      line('hoenn', 1, 'fire', [255, 256, 257], ['Torchic', 'Combusken', 'Blaziken'], { id: 10050, name: 'Mega Blaziken' }),
      line('hoenn', 2, 'water', [258, 259, 260], ['Mudkip', 'Marshtomp', 'Swampert'], { id: 10064, name: 'Mega Swampert' }),
    ],
  },
  {
    key: 'sinnoh',
    name: 'Sinnoh',
    starters: [
      line('sinnoh', 0, 'grass', [387, 388, 389], ['Turtwig', 'Grotle', 'Torterra']),
      line('sinnoh', 1, 'fire', [390, 391, 392], ['Chimchar', 'Monferno', 'Infernape']),
      line('sinnoh', 2, 'water', [393, 394, 395], ['Piplup', 'Prinplup', 'Empoleon']),
    ],
  },
  {
    key: 'unova',
    name: 'Unova',
    starters: [
      line('unova', 0, 'grass', [495, 496, 497], ['Snivy', 'Servine', 'Serperior']),
      line('unova', 1, 'fire', [498, 499, 500], ['Tepig', 'Pignite', 'Emboar']),
      line('unova', 2, 'water', [501, 502, 503], ['Oshawott', 'Dewott', 'Samurott']),
    ],
  },
  {
    key: 'kalos',
    name: 'Kalos',
    starters: [
      line('kalos', 0, 'grass', [650, 651, 652], ['Chespin', 'Quilladin', 'Chesnaught']),
      line('kalos', 1, 'fire', [653, 654, 655], ['Fennekin', 'Braixen', 'Delphox']),
      line('kalos', 2, 'water', [656, 657, 658], ['Froakie', 'Frogadier', 'Greninja'], { id: 10117, name: 'Ash-Greninja', kind: 'bond' }),
    ],
  },
  {
    key: 'alola',
    name: 'Alola',
    starters: [
      line('alola', 0, 'grass', [722, 723, 724], ['Rowlet', 'Dartrix', 'Decidueye']),
      line('alola', 1, 'fire', [725, 726, 727], ['Litten', 'Torracat', 'Incineroar']),
      line('alola', 2, 'water', [728, 729, 730], ['Popplio', 'Brionne', 'Primarina']),
    ],
  },
  {
    key: 'galar',
    name: 'Galar',
    starters: [
      line('galar', 0, 'grass', [810, 811, 812], ['Grookey', 'Thwackey', 'Rillaboom']),
      line('galar', 1, 'fire', [813, 814, 815], ['Scorbunny', 'Raboot', 'Cinderace']),
      line('galar', 2, 'water', [816, 817, 818], ['Sobble', 'Drizzile', 'Inteleon']),
    ],
  },
  {
    key: 'special',
    name: 'Special',
    starters: [
      line('special', 0, 'electric', [172, 25, 26], ['Pichu', 'Pikachu', 'Raichu']),
      line('special', 1, 'rock', [95, 208], ['Onix', 'Steelix'], { id: 10072, name: 'Mega Steelix' }),
      line('special', 2, 'ghost', [92, 93, 94], ['Gastly', 'Haunter', 'Gengar'], { id: 10038, name: 'Mega Gengar' }),
      line('special', 3, 'fairy', [175, 176, 468], ['Togepi', 'Togetic', 'Togekiss']),
    ],
  },
  {
    key: 'wings',
    name: 'Wings',
    starters: [
      line('wings', 0, 'flying', [16, 17, 18], ['Pidgey', 'Pidgeotto', 'Pidgeot'], { id: 10073, name: 'Mega Pidgeot' }),
      line('wings', 1, 'flying', [396, 397, 398], ['Starly', 'Staravia', 'Staraptor']),
      line('wings', 2, 'flying', [661, 662, 663], ['Fletchling', 'Fletchinder', 'Talonflame']),
      line('wings', 3, 'flying', [714, 715], ['Noibat', 'Noivern']),
      line('wings', 4, 'flying', [731, 732, 733], ['Pikipek', 'Trumbeak', 'Toucannon']),
    ],
  },
  {
    key: 'dragons',
    name: 'Dragons',
    starters: [
      line('dragons', 0, 'dragon', [147, 148, 149], ['Dratini', 'Dragonair', 'Dragonite']),
      line('dragons', 1, 'dragon', [443, 444, 445], ['Gible', 'Gabite', 'Garchomp'], { id: 10058, name: 'Mega Garchomp' }),
      line('dragons', 2, 'dragon', [371, 372, 373], ['Bagon', 'Shelgon', 'Salamence'], { id: 10089, name: 'Mega Salamence' }),
      line('dragons', 3, 'dragon', [610, 611, 612], ['Axew', 'Fraxure', 'Haxorus']),
    ],
  },
  {
    key: 'wild',
    name: 'Wild',
    starters: [
      line('wild', 0, 'rock', [246, 247, 248], ['Larvitar', 'Pupitar', 'Tyranitar'], { id: 10049, name: 'Mega Tyranitar' }),
      line('wild', 1, 'dark', [551, 552, 553], ['Sandile', 'Krokorok', 'Krookodile']),
      line('wild', 2, 'dark', [559, 560], ['Scraggy', 'Scrafty']),
      line('wild', 3, 'steel', [304, 305, 306], ['Aron', 'Lairon', 'Aggron'], { id: 10053, name: 'Mega Aggron' }),
    ],
  },
  {
    key: 'mystic',
    name: 'Mystic',
    starters: [
      line('mystic', 0, 'psychic', [63, 64, 65], ['Abra', 'Kadabra', 'Alakazam'], { id: 10037, name: 'Mega Alakazam' }),
      line('mystic', 1, 'fighting', [447, 448], ['Riolu', 'Lucario'], { id: 10059, name: 'Mega Lucario' }),
      line('mystic', 2, 'psychic', [280, 281, 282], ['Ralts', 'Kirlia', 'Gardevoir'], { id: 10051, name: 'Mega Gardevoir' }),
      // Gallade is Kirlia's other evolution. The line model keeps one canonical path per line, so
      // he stands as his own partner: picked already evolved, with Mega Gallade at Lv32.
      line('mystic', 3, 'psychic', [475], ['Gallade'], { id: 10068, name: 'Mega Gallade' }),
      line('mystic', 4, 'fighting', [66, 67, 68], ['Machop', 'Machoke', 'Machamp']),
    ],
  },
  {
    key: 'volt',
    name: 'Volt',
    starters: [
      line('volt', 0, 'electric', [403, 404, 405], ['Shinx', 'Luxio', 'Luxray']),
      line('volt', 1, 'electric', [239, 125, 466], ['Elekid', 'Electabuzz', 'Electivire']),
    ],
  },
]

// Every starter is open from the first launch: a trainer may pick any line and raise it as far as they like.
// A region can still opt into a lock with `unlock: { hint, test(state) }`; none do now, and the chooser
// (ChooserScreen) already handles it, so a lock can be added back later without touching the screens.
export const isRegionLocked = (region, state) => !!region.unlock && !region.unlock.test(state)

export const getLine = (region, index) => REGIONS.find((r) => r.key === region)?.starters[index] ?? null
export const lineByKey = (key) => REGIONS.flatMap((r) => r.starters).find((l) => l.key === key) ?? null
export const regionTotal = (region) => region.starters.reduce((n, l) => n + l.ids.length, 0)

// Every species by id: its line, stage within the line, name and type.
const SPECIES = Object.fromEntries(
  REGIONS.flatMap((r) =>
    r.starters.flatMap((l) => l.ids.map((id, stage) => [id, { id, line: l, stage, name: l.names[stage], type: l.type, special: isMegaForm(l, stage), mega: isMegaForm(l, stage) && l.mega.kind === 'mega' }])),
  ),
)
export const species = (id) => SPECIES[id] ?? null
export const DEX_TOTAL = REGIONS.reduce((n, r) => n + regionTotal(r), 0)
export const ALL_SPECIES_IDS = Object.keys(SPECIES).map(Number)
