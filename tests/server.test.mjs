import test from 'node:test'
import assert from 'node:assert/strict'
import { checkSession, overlaps, MIN_MINUTES, MAX_MINUTES } from '../server/src/sessionRules.ts'

const NOW = Date.parse('2026-11-20T12:00:00.000Z')
const ID = '123e4567-e89b-42d3-a456-426614174000'
const iso = (msAgo) => new Date(NOW - msAgo).toISOString()
const session = (over = {}) => ({ id: ID, endedAt: iso(60_000), minutes: 25, ...over })

test('1 to 60 whole minutes are accepted, nothing else', () => {
  for (const m of [1, 2, 5, 25, 45, 60]) assert.equal(checkSession(session({ minutes: m }), NOW), null, `${m} min`)
  for (const m of [0, -1, 61, 120, 25.5, NaN, Infinity, '25', null, undefined]) assert.equal(checkSession(session({ minutes: m }), NOW), 'bad_minutes', `${m}`)
  assert.equal(MIN_MINUTES, 1)
  assert.equal(MAX_MINUTES, 60)
})

test('ids must be uuids', () => {
  for (const id of ['', 'abc', 123, null, '123e4567-e89b-42d3-a456-42661417400', "'; drop table--"]) assert.equal(checkSession(session({ id }), NOW), 'bad_id')
})

test('timestamps: invalid, future and old sessions are refused', () => {
  assert.equal(checkSession(session({ endedAt: 'yesterday' }), NOW), 'bad_time')
  assert.equal(checkSession(session({ endedAt: 12345 }), NOW), 'bad_time')
  assert.equal(checkSession(session({ endedAt: iso(-5 * 60_000) }), NOW), 'future')
  assert.equal(checkSession(session({ endedAt: iso(-60_000) }), NOW), null, 'a minute of clock drift is fine')
  assert.equal(checkSession(session({ endedAt: iso(15 * 24 * 3600_000) }), NOW), 'too_old')
  assert.equal(checkSession(session({ endedAt: iso(13 * 24 * 3600_000) }), NOW), null)
})

test('when a start time is sent, the minutes must fit between start and end', () => {
  const ended = NOW - 60_000
  const at = (startedMsBeforeEnd) => new Date(ended - startedMsBeforeEnd).toISOString()
  assert.equal(checkSession(session({ minutes: 25, startedAt: at(25 * 60_000) }), NOW), null)
  assert.equal(checkSession(session({ minutes: 25, startedAt: at(40 * 60_000) }), NOW), null, 'pauses make the wall clock longer, never shorter')
  assert.equal(checkSession(session({ minutes: 60, startedAt: at(5 * 60_000) }), NOW), 'too_short', '60 minutes claimed in 5')
  assert.equal(checkSession(session({ minutes: 25, startedAt: 'nope' }), NOW), 'bad_time')
  assert.equal(checkSession(session({ minutes: 25, startedAt: at(30 * 3600_000) }), NOW), 'too_long')
})

test('overlap: a session cannot cover time another already covers', () => {
  const end = Date.parse('2026-10-23T10:00:00Z')
  const a = { endedAt: end, minutes: 25 }
  assert.equal(overlaps({ endedAt: end + 10 * 60_000, minutes: 25 }, a), true, 'starts 15 minutes before a ends')
  assert.equal(overlaps({ endedAt: end + 25 * 60_000, minutes: 25 }, a), false, 'starts exactly as a ends')
  assert.equal(overlaps({ endedAt: end + 24.6 * 60_000, minutes: 25 }, a), false, 'within the 30 second grace')
  assert.equal(overlaps({ endedAt: end, minutes: 25 }, a), true, 'same session')
  assert.equal(overlaps({ endedAt: end + 30 * 60_000, minutes: 60 }, a), true, 'a long session over a short one')
  assert.equal(overlaps({ endedAt: end - 5 * 60_000, minutes: 1 }, a), true, 'a 1-minute session inside it')
  assert.equal(overlaps({ endedAt: end + 5 * 60_000, minutes: 1 }, a), false, 'a 1-minute session after it')
  assert.equal(overlaps({ endedAt: end - 25 * 60_000, minutes: 25 }, a), false, 'ends as a starts')
  // many short sessions cannot add up to more than the time that passed
  const spans = Array.from({ length: 10 }, (_, i) => ({ endedAt: end + i * 60_000, minutes: 1 }))
  const accepted = []
  for (const s of spans) if (!accepted.some((x) => overlaps(s, x))) accepted.push(s)
  assert.equal(accepted.length, 10, 'ten back-to-back 1-minute sessions are real')
  const stacked = Array.from({ length: 10 }, () => ({ endedAt: end, minutes: 1 }))
  const kept = []
  for (const s of stacked) if (!kept.some((x) => overlaps(s, x))) kept.push(s)
  assert.equal(kept.length, 1, 'ten claimed at the same moment count once')
})

test('sessions from before the history wipe are refused', async () => {
  const { HISTORY_STARTS_AT } = await import('../server/src/sessionRules.ts')
  const at = HISTORY_STARTS_AT + 60 * 60_000
  const s = (endedAt) => ({ id: '123e4567-e89b-42d3-a456-426614174000', minutes: 25, endedAt: new Date(endedAt).toISOString() })
  assert.equal(checkSession(s(HISTORY_STARTS_AT - 1000), at), 'too_old')
  assert.equal(checkSession(s(HISTORY_STARTS_AT + 30 * 60_000), at), null)
})

test('training status: only a running session end time within one session is accepted, and it lapses by itself', async () => {
  const { parseTrainingUntil, isTraining, MAX_SESSION_MS } = await import('../server/src/presenceRules.ts')
  const now = NOW
  assert.deepEqual(parseTrainingUntil(null, now), { ok: true, until: null })
  assert.equal(parseTrainingUntil(new Date(now + 25 * 60_000).toISOString(), now).until.getTime(), now + 25 * 60_000)
  for (const bad of [new Date(now - 1000).toISOString(), new Date(now + MAX_SESSION_MS + 1000).toISOString(), 'soon', 12345, undefined, {}]) {
    assert.equal(parseTrainingUntil(bad, now).ok, false, String(bad))
  }
  assert.equal(isTraining(new Date(now + 1000), now), true)
  assert.equal(isTraining(new Date(now - 1000), now), false, 'a session that ended is no longer training')
  assert.equal(isTraining(null, now), false)
})

test('avatar frame: a short lowercase id, or null for the classic frame; anything else leaves it as it is', async () => {
  const { parseFrame } = await import('../server/src/profileRules.ts')
  assert.equal(parseFrame(undefined), undefined, 'absent: leave as is')
  assert.equal(parseFrame(null), null, 'null: back to the classic frame')
  for (const id of ['gold-marathon', 'classic', 'streak-30', '100-days', 'a', 'x'.repeat(32)]) assert.equal(parseFrame(id), id, id)
  const tooLong = 'x'.repeat(33)
  const badChars = ['', 'Gold-Marathon', 'gold marathon', 'gold_marathon', 'gold.marathon', 'gold-marathon\n', 'émeraude', '<b>gold</b>', "'; drop table--"]
  const notStrings = [5, 0, 123, true, {}, ['gold']] // RegExp.test would read most of these as strings that match
  for (const bad of [tooLong, ...badChars, ...notStrings]) assert.equal(parseFrame(bad), undefined, JSON.stringify(bad))
})
