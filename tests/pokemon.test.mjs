import test from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import {
  REGIONS, species, stageFor, getLine, lineByKey, isRegionLocked, isFinalNormal, MEGA_LEVEL, MASTER_LEVEL, ALL_SPECIES_IDS, DEX_TOTAL, levelFor, XP_PER_LEVEL, FORM_KINDS, formKind,
} from '../src/data/pokemon.js'

const lines = REGIONS.flatMap((r) => r.starters)
const byFirst = (name) => lines.find((l) => l.stageNames[0] === name)

const THREE = [
  ['Oshawott', 'Dewott', 'Samurott'], ['Snivy', 'Servine', 'Serperior'], ['Tepig', 'Pignite', 'Emboar'],
  ['Scorbunny', 'Raboot', 'Cinderace'], ['Grookey', 'Thwackey', 'Rillaboom'], ['Sobble', 'Drizzile', 'Inteleon'],
  ['Turtwig', 'Grotle', 'Torterra'], ['Chimchar', 'Monferno', 'Infernape'], ['Piplup', 'Prinplup', 'Empoleon'],
  ['Pidgey', 'Pidgeotto', 'Pidgeot'], ['Gible', 'Gabite', 'Garchomp'], ['Larvitar', 'Pupitar', 'Tyranitar'],
  ['Bagon', 'Shelgon', 'Salamence'], ['Starly', 'Staravia', 'Staraptor'], ['Fletchling', 'Fletchinder', 'Talonflame'],
  ['Axew', 'Fraxure', 'Haxorus'], ['Sandile', 'Krokorok', 'Krookodile'], ['Dratini', 'Dragonair', 'Dragonite'],
  ['Abra', 'Kadabra', 'Alakazam'], ['Rowlet', 'Dartrix', 'Decidueye'], ['Litten', 'Torracat', 'Incineroar'],
  ['Popplio', 'Brionne', 'Primarina'],
  ['Shinx', 'Luxio', 'Luxray'], ['Elekid', 'Electabuzz', 'Electivire'], ['Togepi', 'Togetic', 'Togekiss'],
  ['Ralts', 'Kirlia', 'Gardevoir'], ['Machop', 'Machoke', 'Machamp'], ['Aron', 'Lairon', 'Aggron'],
  ['Pikipek', 'Trumbeak', 'Toucannon'],
]
const TWO = [['Scraggy', 'Scrafty'], ['Riolu', 'Lucario'], ['Noibat', 'Noivern'], ['Onix', 'Steelix']]

test('every requested three-stage line exists with canonical names', () => {
  for (const names of THREE) {
    const l = byFirst(names[0])
    assert.ok(l, `${names[0]} line missing`)
    assert.deepEqual(l.stageNames, names)
    assert.equal(l.stages.length, 3)
  }
})

test('every requested two-stage line exists', () => {
  for (const names of TWO) {
    const l = byFirst(names[0])
    assert.ok(l, `${names[0]} line missing`)
    assert.deepEqual(l.stageNames, names)
    assert.equal(l.stages.length, 2)
  }
})

test('cross-generation lines carry their canonical stage ids', () => {
  // Elekid and Togepi are babies the National Dex added after their evolutions: their stage ids
  // do not run in order, so they cannot live in the consecutive-id test above.
  assert.deepEqual(byFirst('Elekid').stages, [239, 125, 466])
  assert.deepEqual(byFirst('Togepi').stages, [175, 176, 468])
})

test('the requested partners live in the right regions, appended after the existing lines', () => {
  const expect = {
    'special-3': ['Togepi', 'fairy'], 'wings-4': ['Pikipek', 'flying'], 'wild-3': ['Aron', 'steel'],
    'mystic-2': ['Ralts', 'psychic'], 'mystic-3': ['Gallade', 'psychic'], 'mystic-4': ['Machop', 'fighting'],
    'volt-0': ['Shinx', 'electric'], 'volt-1': ['Elekid', 'electric'],
  }
  assert.equal(REGIONS.length, 14)
  for (const [key, [name, type]] of Object.entries(expect)) {
    const l = lineByKey(key)
    assert.ok(l, `${key} missing`)
    assert.equal(l.stageNames[0], name, key)
    assert.equal(l.type, type, key)
  }
})

test('Gallade stands alone: final from Lv1, no normal evolutions, Mega Gallade at Lv32', () => {
  const gallade = lineByKey('mystic-3')
  assert.deepEqual(gallade.stages, [475])
  assert.deepEqual(gallade.stageNames, ['Gallade'])
  assert.deepEqual(gallade.evolve, [])
  assert.equal(gallade.mega.id, 10068)
  assert.deepEqual([1, 31, 32, 60].map((lv) => stageFor(lv, gallade)), [0, 0, 1, 1])
  assert.equal(gallade.names[stageFor(32, gallade)], 'Mega Gallade')
  // he is his line's final form from the first level, so a fresh Gallade already counts as fully raised
  assert.equal(isFinalNormal(1, gallade), true)
  assert.equal(species(10068).mega, true)
  assert.equal(species(10068).name, 'Mega Gallade')
})

test('Pidgey is spelled correctly everywhere', () => {
  const all = lines.flatMap((l) => l.names).join(' ')
  assert.ok(all.includes('Pidgey'))
  assert.ok(!/Pege/i.test(all))
})

test('national dex ids of the new lines are the canonical ones', () => {
  const expect = { Oshawott: 501, Snivy: 495, Tepig: 498, Scorbunny: 813, Grookey: 810, Sobble: 816, Turtwig: 387, Chimchar: 390, Piplup: 393, Pidgey: 16, Gible: 443, Larvitar: 246, Bagon: 371, Starly: 396, Fletchling: 661, Axew: 610, Sandile: 551, Dratini: 147, Abra: 63, Rowlet: 722, Litten: 725, Popplio: 728, Scraggy: 559, Riolu: 447, Noibat: 714, Shinx: 403, Ralts: 280, Machop: 66, Aron: 304, Pikipek: 731 }
  for (const [name, id] of Object.entries(expect)) {
    const l = byFirst(name)
    assert.equal(l.stages[0], id, name)
    // each line's stages run in order (the dex number rises by one per stage)
    l.stages.forEach((s, i) => assert.equal(s, id + i, `${l.stageNames[i]}`))
  }
})

test('species ids are unique and every id resolves to its own line and name', () => {
  const ids = lines.flatMap((l) => l.ids)
  assert.equal(new Set(ids).size, ids.length, 'duplicate species id')
  assert.equal(ids.length, DEX_TOTAL)
  for (const id of ids) assert.equal(species(id).id, id)
})

test('ids that existed before this change are unchanged', () => {
  // [region, index] -> first form ids as shipped before: partner saves point at these.
  const before = {
    'kanto-0': [1, 2, 3], 'kanto-1': [4, 5, 6], 'kanto-2': [7, 8, 9], 'johto-0': [152, 153, 154], 'johto-1': [155, 156, 157], 'johto-2': [158, 159, 160],
    'hoenn-0': [252, 253, 254], 'hoenn-1': [255, 256, 257], 'hoenn-2': [258, 259, 260], 'kalos-0': [650, 651, 652], 'kalos-1': [653, 654, 655],
    'kalos-2': [656, 657, 658], 'special-0': [172, 25, 26], 'special-1': [95, 208], 'special-2': [92, 93, 94],
  }
  for (const [key, ids] of Object.entries(before)) assert.deepEqual(lineByKey(key).stages, ids, key)
  assert.equal(getLine('special', 1).mega.id, 10072, 'Mega Steelix id')
})

test('normal evolution happens at Lv5 and Lv12 (three stages) or Lv10 (two stages)', () => {
  const three = getLine('kanto', 0)
  assert.deepEqual([4, 5, 11, 12, 16].map((lv) => stageFor(lv, three)), [0, 1, 1, 2, 2])
  const two = getLine('special', 1)
  assert.deepEqual([9, 10, 12, 16].map((lv) => stageFor(lv, two)), [0, 1, 1, 1])
})

test('a special final form (Mega or Bond) is separate: Lv32, final stage only, never a normal stage', () => {
  for (const l of lines) {
    if (!l.mega) continue
    assert.ok(!l.stages.includes(l.mega.id), `${l.mega.name} is not a normal stage`)
    assert.equal(l.mega.level, MEGA_LEVEL)
    assert.equal(stageFor(MEGA_LEVEL - 1, l), l.stages.length - 1, `${l.mega.name} must wait for Lv${MEGA_LEVEL}`)
    assert.equal(stageFor(MEGA_LEVEL, l), l.stages.length, `${l.mega.name} unlocks at Lv${MEGA_LEVEL}`)
    assert.equal(l.ids.at(-1), l.mega.id)
    assert.ok(species(l.mega.id).special)
    assert.equal(species(l.mega.id).mega, l.mega.kind === 'mega', `${l.mega.name}: only a Mega counts as a Mega`)
    assert.ok(formKind(l), `${l.mega.name} has a known kind`)
  }
  // species without a canonical Mega form never get one
  for (const name of ['Pikachu', 'Dratini', 'Starly', 'Chikorita', 'Tepig', 'Piplup']) {
    const l = lines.find((x) => x.stageNames[0] === name || x.stageNames[1] === name)
    assert.equal(l.mega, null, name)
    assert.equal(stageFor(60, l), l.stages.length - 1, `${name} stays at its last normal stage`)
  }
  assert.equal(levelFor(1550), 32)
})

test('Mega Steelix keeps its place: Steelix until Lv32, Mega Steelix after', () => {
  const onix = getLine('special', 1)
  assert.equal(onix.names[stageFor(12, onix)], 'Steelix')
  assert.equal(onix.names[stageFor(31, onix)], 'Steelix')
  assert.equal(onix.names[stageFor(32, onix)], 'Mega Steelix')
})

test('the Bond form is named as a Bond Evolution and is not counted as a Mega', () => {
  const bond = lines.filter((l) => l.mega?.kind === 'bond')
  assert.deepEqual(bond.map((l) => l.mega.id), [10117])
  assert.equal(formKind(bond[0]), FORM_KINDS.bond)
  assert.equal(species(10117).special, true)
  assert.equal(species(10117).mega, false)
  assert.equal(formKind(byFirst('Charmander')), FORM_KINDS.mega)
  assert.equal(formKind(byFirst('Chikorita')), null)
})

test('no starter is locked: every region and line is open from the first launch', () => {
  const fresh = { partner: null, roster: {}, mastered: [] }
  assert.equal(REGIONS.length >= 13, true)
  for (const r of REGIONS) assert.equal(isRegionLocked(r, fresh), false, `${r.key} should be open`)
  assert.equal(MASTER_LEVEL, 16)
})

// Forms that use another form's cry instead of a file of their own.
const SHARED_CRIES = { 10117: 658 }

test('every species has its sprite, cry and sleeping sprite on disk and registered', () => {
  const sprites = readFileSync(new URL('../src/data/sprites.js', import.meta.url), 'utf8')
  const sounds = readFileSync(new URL('../src/data/sounds.js', import.meta.url), 'utf8')
  for (const id of ALL_SPECIES_IDS) {
    const cry = SHARED_CRIES[id] ?? id
    for (const file of [`assets/pokemon/anim/${id}.gif`, `assets/cries/${cry}.mp3`, `assets/pokemon/sleep/${id}.png`]) {
      assert.ok(existsSync(new URL(`../${file}`, import.meta.url)), `${file} missing`)
    }
    assert.ok(new RegExp(`^\\s+${id}: \\{ src: require\\('../../assets/pokemon/anim/${id}\\.gif'\\)`, 'm').test(sprites), `sprites.js lacks ${id}`)
    assert.ok(new RegExp(`sleep: require\\('../../assets/pokemon/sleep/${id}\\.png'\\)`).test(sprites.split('\n').find((l) => l.includes(`  ${id}: {`))), `sleep sprite not wired for ${id}`)
    assert.ok(sounds.includes(`${id}: require('../../assets/cries/${cry}.mp3')`), `sounds.js lacks cry ${id}`)
  }
})
