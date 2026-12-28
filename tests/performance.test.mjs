import test from 'node:test'
import assert from 'node:assert/strict'
import { positionAt, standAt, steps, walkTo } from '../src/logic/walk.js'
import { createPlayerPool } from '../src/logic/playerPool.js'

const linear = (t) => t

test('walk: the position is known at any moment without asking the animation', () => {
  const leg = walkTo(20, 120, 50, 1000) // 100 px at 50 px/s: two seconds
  assert.equal(leg.duration, 2000)
  assert.equal(positionAt(leg, 1000, linear), 20)
  assert.equal(positionAt(leg, 2000, linear), 70)
  assert.equal(positionAt(leg, 9000, linear), 120, 'it stays where it arrived')
  assert.equal(positionAt(walkTo(120, 20, 50, 0), 500, linear), 95, 'and walks back the other way')
  assert.equal(positionAt(standAt(33), 5, linear), 33)
  assert.equal(positionAt(walkTo(5, 5, 50, 0), 0, linear), 5, 'a walk to the same spot')
})

test('walk cycle: each pose is held, then jumps to the next', () => {
  const { inputRange, outputRange } = steps([0, -4, 0, -4])
  assert.deepEqual(outputRange, [0, 0, -4, -4, 0, 0, -4, -4])
  assert.ok(inputRange.every((v, i) => i === 0 || v > inputRange[i - 1]), 'always increasing')
  assert.equal(inputRange[0], 0)
})

function pool(max) {
  const released = []
  let made = 0
  const p = createPlayerPool({ max, create: (key) => ({ key, playing: false, n: ++made }), release: (x) => released.push(x.key) })
  return { p, released, made: () => made }
}

test('sound players: nothing is open until a sound plays, and never more than the limit', () => {
  const { p, released } = pool(2)
  assert.equal(p.size, 0)
  p.use('a')
  p.use('b')
  p.use('a') // used again, so b is now the oldest
  p.use('c')
  assert.deepEqual(released, ['b'])
  assert.equal(p.size, 2)
})

test('sound players: a repeated sound reuses its player', () => {
  const { p, made } = pool(2)
  assert.equal(p.use('a'), p.use('a'))
  assert.equal(made(), 1)
})

test('sound players: one that is still playing is never cut off', () => {
  const { p, released } = pool(1)
  p.use('song').playing = true
  p.use('tap')
  assert.deepEqual(released, [])
  p.peek('song').playing = false
  p.use('cry')
  assert.deepEqual(released, ['song', 'tap'])
})
