// The one place that ties a move's displayed name to the animation that plays for it.
// Every move has an id (its name as a slug), the type colours it borrows, and `fx.kind`: one of
// the small set of reusable effects drawn by components/pokemon/AttackEffect.js. A move can only
// show an effect that exists in ATTACK_KINDS, and a test checks every moveset against this table,
// so a label can no longer drift away from what is played.

// whip: a vine lashes out · leaves: flying leaves · beam: solid stream · stream: thin jet + droplets
// orbs: fireballs in a line · ball: one growing orb · arc: lobbed stones · erupt: stones rise from the ground
// zap: crackling bolts to the target · strike: bolts fall from above · bubbles: floating rings
// swirl: wind spirals · pulse: expanding rings · lunge: the Pokémon charges in and `mark` lands
export const ATTACK_KINDS = ['whip', 'leaves', 'beam', 'stream', 'orbs', 'ball', 'arc', 'erupt', 'zap', 'strike', 'bubbles', 'swirl', 'pulse', 'lunge']

// marks drawn at the point of impact for lunge moves
export const IMPACT_MARKS = ['slash', 'claw', 'fist', 'bite', 'tail', 'star']

const move = (name, type, fx) => ({ id: slug(name), name, type, fx })
export const slug = (name) => name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')

const LIST = [
  move('Vine Whip', 'grass', { kind: 'whip' }),
  move('Razor Leaf', 'grass', { kind: 'leaves' }),
  move('Solar Beam', 'grass', { kind: 'beam', thick: 34 }),

  move('Ember', 'fire', { kind: 'orbs' }),
  move('Flamethrower', 'fire', { kind: 'beam', thick: 26, flicker: true }),
  move('Fire Blast', 'fire', { kind: 'ball', big: true }),

  move('Water Gun', 'water', { kind: 'stream' }),
  move('Bubble Beam', 'water', { kind: 'bubbles' }),
  move('Hydro Pump', 'water', { kind: 'beam', thick: 34 }),

  move('Thunder Shock', 'electric', { kind: 'zap' }),
  move('Thunderbolt', 'electric', { kind: 'zap', long: true }),
  move('Thunder', 'electric', { kind: 'strike' }),

  move('Rock Throw', 'rock', { kind: 'arc' }),
  move('Iron Tail', 'rock', { kind: 'lunge', mark: 'tail' }),
  move('Stone Edge', 'rock', { kind: 'erupt' }),

  move('Lick', 'ghost', { kind: 'lunge', mark: 'bite' }),
  move('Shadow Punch', 'ghost', { kind: 'lunge', mark: 'fist' }),
  move('Shadow Ball', 'ghost', { kind: 'ball' }),

  move('Gust', 'flying', { kind: 'swirl' }),
  move('Wing Attack', 'flying', { kind: 'lunge', mark: 'slash' }),
  move('Hurricane', 'flying', { kind: 'swirl', big: true }),

  move('Dragon Breath', 'dragon', { kind: 'stream', glow: true }),
  move('Dragon Claw', 'dragon', { kind: 'lunge', mark: 'claw' }),
  move('Dragon Pulse', 'dragon', { kind: 'pulse' }),

  move('Confusion', 'psychic', { kind: 'pulse' }),
  move('Psybeam', 'psychic', { kind: 'beam', thick: 22 }),
  move('Psychic', 'psychic', { kind: 'pulse', big: true }),

  move('Karate Chop', 'fighting', { kind: 'lunge', mark: 'star' }),
  move('Brick Break', 'fighting', { kind: 'lunge', mark: 'fist' }),
  move('Aura Sphere', 'fighting', { kind: 'ball', big: true }),

  move('Bite', 'dark', { kind: 'lunge', mark: 'bite' }),
  move('Feint Attack', 'dark', { kind: 'lunge', mark: 'slash' }),
  move('Dark Pulse', 'dark', { kind: 'pulse', big: true }),

  move('Fairy Wind', 'fairy', { kind: 'pulse' }),
  move('Draining Kiss', 'fairy', { kind: 'lunge', mark: 'star' }),
  move('Moonblast', 'fairy', { kind: 'ball', big: true }),

  move('Metal Claw', 'steel', { kind: 'lunge', mark: 'claw' }),
  move('Flash Cannon', 'steel', { kind: 'beam', thick: 22 }),
  move('Meteor Mash', 'steel', { kind: 'ball', big: true }),
]

export const MOVES = Object.fromEntries(LIST.map((m) => [m.id, m]))

// A type's moves, one per stage (a Mega form uses the last).
export const MOVESETS = Object.entries(
  LIST.reduce((sets, m) => ((sets[m.type] ??= []).push(m.id), sets), {}),
).reduce((acc, [type, ids]) => ({ ...acc, [type]: ids }), {})

export const moveFor = (type, stage) => {
  const set = MOVESETS[type] ?? MOVESETS.fire
  return MOVES[set[Math.min(stage, set.length - 1)]]
}
