import test from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import {
  REGIONS, species, stageFor, getLine, lineByKey, isRegionLocked, MEGA_LEVEL, MASTER_LEVEL, ALL_SPECIES_IDS, DEX_TOTAL, levelFor,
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

test('Pidgey is spelled correctly everywhere', () => {
  const all = lines.flatMap((l) => l.names).join(' ')
  assert.ok(all.includes('Pidgey'))
  assert.ok(!/Pege/i.test(all))
})

test('national dex ids of the new lines are the canonical ones', () => {
  const expect = { Oshawott: 501, Snivy: 495, Tepig: 498, Scorbunny: 813, Grookey: 810, Sobble: 816, Turtwig: 387, Chimchar: 390, Piplup: 393, Pidgey: 16, Gible: 443, Larvitar: 246, Bagon: 371, Starly: 396, Fletchling: 661, Axew: 610, Sandile: 551, Dratini: 147, Abra: 63, Rowlet: 722, Litten: 725, Popplio: 728, Scraggy: 559, Riolu: 447, Noibat: 714 }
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

test('Mega Evolution is separate: Lv32, final stage only, never a normal stage', () => {
  for (const l of lines) {
    if (!l.mega) continue
    assert.ok(!l.stages.includes(l.mega.id), `${l.mega.name} is not a normal stage`)
    assert.equal(l.mega.level, MEGA_LEVEL)
    assert.equal(stageFor(MEGA_LEVEL - 1, l), l.stages.length - 1, `${l.mega.name} must wait for Lv${MEGA_LEVEL}`)
    assert.equal(stageFor(MEGA_LEVEL, l), l.stages.length, `${l.mega.name} unlocks at Lv${MEGA_LEVEL}`)
    assert.equal(l.ids.at(-1), l.mega.id)
    assert.ok(species(l.mega.id).mega)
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

test('the Special groups unlock when a partner is mastered', () => {
  const locked = REGIONS.filter((r) => r.unlock)
  assert.ok(locked.length >= 5)
  for (const r of locked) {
    assert.equal(isRegionLocked(r, { mastered: [] }), true)
    assert.equal(isRegionLocked(r, { mastered: ['kanto-0'] }), false)
  }
  assert.equal(MASTER_LEVEL, 16)
})

test('every species has its sprite, cry and sleeping sprite on disk and registered', () => {
  const sprites = readFileSync(new URL('../src/data/sprites.js', import.meta.url), 'utf8')
  const sounds = readFileSync(new URL('../src/data/sounds.js', import.meta.url), 'utf8')
  for (const id of ALL_SPECIES_IDS) {
    for (const file of [`assets/pokemon/anim/${id}.gif`, `assets/cries/${id}.mp3`, `assets/pokemon/sleep/${id}.png`]) {
      assert.ok(existsSync(new URL(`../${file}`, import.meta.url)), `${file} missing`)
    }
    assert.ok(new RegExp(`^\\s+${id}: \\{ src: require\\('../../assets/pokemon/anim/${id}\\.gif'\\)`, 'm').test(sprites), `sprites.js lacks ${id}`)
    assert.ok(new RegExp(`sleep: require\\('../../assets/pokemon/sleep/${id}\\.png'\\)`).test(sprites.split('\n').find((l) => l.includes(`  ${id}: {`))), `sleep sprite not wired for ${id}`)
    assert.ok(sounds.includes(`${id}: require('../../assets/cries/${id}.mp3')`), `sounds.js lacks cry ${id}`)
  }
})
