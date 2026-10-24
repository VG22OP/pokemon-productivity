import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { REGIONS } from '../src/data/pokemon.js'
import { growFraction } from '../src/data/sizing.js'

// sprite sizes straight from sprites.js (it can't be imported here: it requires image files)
const text = readFileSync(new URL('../src/data/sprites.js', import.meta.url), 'utf8')
const dims = {}
for (const m of text.matchAll(/^\s+(\d+): \{ src: [^}]*?w: (\d+), h: (\d+)/gm)) dims[m[1]] = Math.max(+m[2], +m[3])

test('every form of every line is drawn bigger than the one before, Mega forms included', () => {
  for (const line of REGIONS.flatMap((r) => r.starters)) {
    const d = line.ids.map((id) => dims[id])
    assert.ok(d.every(Number.isFinite), `${line.stageNames[0]} line has sprite sizes`)
    const sizes = d.map((_, stage) => growFraction(d, stage))
    sizes.forEach((s, i) => {
      assert.ok(s > 0 && s <= 1, `${line.names[i]} fits the box`)
      if (i) assert.ok(s > sizes[i - 1], `${line.names[i]} (${s.toFixed(2)}) must be bigger than ${line.names[i - 1]} (${sizes[i - 1].toFixed(2)})`)
    })
    assert.equal(sizes.at(-1), 1, `${line.names.at(-1)} is the biggest`)
  }
})
